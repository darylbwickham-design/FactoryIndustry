#include "IndustryProviderRegistry.h"
#include "IndustryEquipment.h"
#include "IndustryNativeRoles.h"
#include "FactoryWorldPlan.h"
#include "AssetRegistry/AssetRegistryModule.h"
#include "FGFactoryConnectionComponent.h"
#include "FGPipeConnectionComponent.h"
#include "FGRecipe.h"
#include "FGSchematic.h"
#include "Misc/SecureHash.h"
#include "Misc/FileHelper.h"
#include "Misc/PackageName.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Module/GameWorldModule.h"
#include "Registry/ModContentRegistry.h"
#include "Resources/FGBuildingDescriptor.h"
#include "Unlocks/FGUnlockRecipe.h"
#include "Unlocks/FGUnlockSchematic.h"
#include "Equipment/FGBuildGun.h"
#include "Interfaces/IPluginManager.h"

namespace IndustryPolicy
{
    const FName Vanilla(TEXT("FactoryIndustry.Profile.Vanilla"));
    bool Owned(const FName Plugin, const FString& Path)
    {
        const FString Owner=Plugin.ToString();
        if (Path.StartsWith(TEXT("/") + Owner + TEXT("/"), ESearchCase::IgnoreCase)) return true;
        if (!Path.StartsWith(TEXT("/Script/"))) return false;
        auto Found=IPluginManager::Get().FindPlugin(Owner);
        if (!Found) return false;
        for (const auto& Module : Found->GetDescriptor().Modules)
            if (Path.StartsWith(TEXT("/Script/")+Module.Name.ToString()+TEXT("."),ESearchCase::IgnoreCase)) return true;
        return false;
    }
    bool Scoped(FName Plugin, FName Id)
    {
        const FString Text = Id.ToString();
        return Text.StartsWith(Plugin.ToString()+TEXT("."),ESearchCase::IgnoreCase) &&
            !Text.EndsWith(TEXT(".")) && !Text.Contains(TEXT("..")) &&
            !Text.Contains(TEXT("/")) && !Text.Contains(TEXT(" "));
    }
    bool ReadPatch(UIndustryProfileAsset& A,FString& Error)
    {
        const FString Name=A.ProfileId.ToString();
        for (const TCHAR C : Name)
            if (!FChar::IsAlnum(C) && C!='_' && C!='.' && C!='-')
            { Error=TEXT("Unsafe profile filename"); return false; }
        FString Root;
        if (!FPackageName::TryConvertLongPackageNameToFilename(TEXT("/")+A.Plugin.ToString()+TEXT("/Industry/Profiles"),Root))
        { Error=TEXT("Missing plugin mount"); return false; }
        FString Json;
        TSharedPtr<FJsonObject> Data;
        if (!FFileHelper::LoadFileToString(Json,*(Root/(Name+TEXT(".json")))) ||
            Json.Len()>65536 || !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Json),Data) || !Data)
        { Error=TEXT("Missing, oversized or malformed settings patch"); return false; }
        double Schema=0,Revision=0;
        FString Profile;
        const TArray<TSharedPtr<FJsonValue>>* Edits=nullptr;
        if (Data->Values.Num()!=4 || !Data->TryGetNumberField(TEXT("schema"),Schema) || Schema!=1 ||
            !Data->TryGetNumberField(TEXT("revision"),Revision) || Revision!=A.ContentRevision ||
            !Data->TryGetStringField(TEXT("profile"),Profile) || !Name.Equals(Profile,ESearchCase::IgnoreCase) ||
            !Data->TryGetArrayField(TEXT("edits"),Edits) || !Edits || Edits->IsEmpty())
        { Error=TEXT("Expected schema 1, matching profile, revision and edits"); return false; }
        for (const auto& Value : *Edits)
        {
            const TSharedPtr<FJsonObject>* Row=nullptr;
            FString Target,Field,Op;
            double Number=0;
            if (!Value || !Value->TryGetObject(Row) || !Row || !Row->IsValid() || (*Row)->Values.Num()!=4 ||
                !(*Row)->TryGetStringField(TEXT("target"),Target) || Target.IsEmpty() || Target.Len()>=NAME_SIZE ||
                !(*Row)->TryGetStringField(TEXT("field"),Field) || !(*Row)->TryGetStringField(TEXT("op"),Op) ||
                Op!=TEXT("replace") || !(*Row)->TryGetNumberField(TEXT("value"),Number) || !FMath::IsFinite(Number) ||
                !((Field==TEXT("Speed") && Number>0 && Number<=100) ||
                (Field==TEXT("PowerMW") && Number>=0 && Number<=1000000)))
            { Error=TEXT("Only finite Speed or PowerMW replacement edits are permitted"); return false; }
            FIndustryMachineSettings& S=A.Settings.AddDefaulted_GetRef();
            S.EquipmentId=*Target;
            if (Field==TEXT("Speed")) S.Speed=float(Number); else S.PowerMW=float(Number);
        }
        return true;
    }
    void DescribePorts(UClass* Type, FIndustryEquipment& Equipment)
    {
        TArray<UObject*> Components;
        Type->GetDefaultObject()->GetDefaultSubobjects(Components);
        for (auto* Object : Components)
        {
            auto* Belt = Cast<UFGFactoryConnectionComponent>(Object);
            auto* Pipe = Cast<UFGPipeConnectionComponent>(Object);
            if (!Belt && !Pipe) continue;
            auto& Port = Equipment.Ports.AddDefaulted_GetRef();
            Port.Name = Object->GetFName();
            Port.Local = CastChecked<USceneComponent>(Object)->GetRelativeTransform();
            Port.Pipe = Pipe != nullptr;
            Port.Output = Pipe ? Pipe->GetPipeConnectionType()==EPipeConnectionType::PCT_PRODUCER :
                Belt->GetDirection()==EFactoryConnectionDirection::FCD_OUTPUT;
        }
        Equipment.Ports.Sort([](const auto& A,const auto& B){ return A.Name.LexicalLess(B.Name); });
    }
}

bool UIndustryProviderRegistry::FindEquipment(FName Id, FIndustryEquipment& Out) const
{
    Out = {};
    FString Key = Id.ToString();
    Key.RemoveFromStart(TEXT("FactoryIndustry.Equipment."), ESearchCase::IgnoreCase);
    UClass* Type = FindIndustryEquipment(*Key);
    for (const auto& Role : IndustryNative::Roles)
    {
        if (!Key.Equals(Role.Key, ESearchCase::IgnoreCase)) continue;
        Out.NativeDescriptor = Role.Descriptor;
        Out.NativePlacement = Role.Recipe;
        Out.NativeActor = TSoftClassPtr<AFGBuildable>(FSoftObjectPath(Role.Path));
        break;
    }
    if (!Type && Out.NativeActor.IsNull()) return false;
    Out.Id = IndustryNative::Full(*Key);
    Out.Actor = Type ? TSoftClassPtr<AFGBuildable>(Type) : Out.NativeActor;
    if (Type) IndustryPolicy::DescribePorts(Type, Out);
    else
    {
        // Blueprint SCS nodes are unavailable on a stripped native CDO.
        // Publish the measured layout, verified against the SDK by the audit.
        static const struct {const TCHAR *Key,*Name; FVector Pin; double Yaw; int32 Lane;} NativePorts[]={
#include "IndustryNativePorts.inl"
        };
        for (const auto& Spec : NativePorts)
        {
            if (!Key.Equals(Spec.Key,ESearchCase::IgnoreCase)) continue;
            auto& Port=Out.Ports.AddDefaulted_GetRef();
            Port.Name=Spec.Name;
            Port.Local=FTransform(FRotator(0,Spec.Yaw,0),Spec.Pin);
            Port.Output=(Spec.Lane%2)!=0;
            Port.Pipe=Spec.Lane>=2;
        }
    }
    return true;
}

TArray<FIndustryEquipment> UIndustryProviderRegistry::ListEquipment() const
{
    TArray<FIndustryEquipment> Result;
    static const struct
    {
        const TCHAR *Key, *Title, *Description;
        int32 L,W,H,MW,In,Out,PipeIn,PipeOut;
        bool Boost;
        float Rate;
    } EquipmentSpecs[] = {
#include "IndustryEquipmentValues.inl"
    };
    for (const auto& Spec : EquipmentSpecs) FindEquipment(Spec.Key,Result.AddDefaulted_GetRef());
    for (const auto& Role : IndustryNative::Roles)
        if (!FindIndustryEquipment(Role.Key)) FindEquipment(Role.Key,Result.AddDefaulted_GetRef());
    return Result;
}

bool UIndustryProviderRegistry::Validate(const UIndustryProfileAsset* A, FString& Error) const
{
    Error.Reset();
    if (!IsValid(A) || A->Plugin.IsNone() || !IndustryPolicy::Owned(A->Plugin,A->GetOutermost()->GetName()) ||
        !IndustryPolicy::Scoped(A->Plugin,A->ProviderId) || !IndustryPolicy::Scoped(A->Plugin,A->ProfileId) ||
        A->ProfileId==IndustryPolicy::Vanilla)
        Error = TEXT("Manifest package, owner and namespaced IDs must agree");
    else if (A->Schema!=1 || A->ApiMajor!=ApiMajor || A->MinApiMinor<0 || A->MinApiMinor>ApiMinor || A->ContentRevision<1)
        Error = TEXT("Expected Industry API 1.1 or earlier 1.x, schema 1 and a positive content revision");
    else if (A->Mode==EIndustryProfileMode::Extend && (A->BaseProfileId.IsNone() ||
        A->BaseRevision<1 || !A->Placements.IsEmpty() || !A->AllowedExtensions.IsEmpty()))
        Error = TEXT("An extension needs a versioned base and cannot change placement policy");
    else if (A->Mode==EIndustryProfileMode::Replace && (!A->BaseProfileId.IsNone() ||
        A->Placements.Num()!=UE_ARRAY_COUNT(IndustryNative::Roles)))
        Error = TEXT("Replace must supply all 20 native dispositions without a base profile");
    if (!Error.IsEmpty()) return false;
    TSet<FName> Seen;
    for (const auto& P : A->Placements)
    {
        FIndustryEquipment Item;
        if (Seen.Contains(P.NativeDescriptor) || !IndustryNative::ByDescriptor(P.NativeDescriptor) ||
            (P.Disposition==EIndustryDisposition::Replace ?
            (!FindEquipment(P.EquipmentId,Item) || P.Gate.IsNull() || P.BuildRecipe.IsNull()) :
            (!P.EquipmentId.IsNone() || !P.Gate.IsNull() || !P.BuildRecipe.IsNull())))
        {
            Error = TEXT("Invalid or duplicate placement ")+P.NativeDescriptor.ToString();
            return false;
        }
        Seen.Add(P.NativeDescriptor);
    }
    for (const auto& P : A->AdditionalBuildings)
    {
        FIndustryEquipment Item;
        if (!P.NativeDescriptor.IsNone() || P.Disposition!=EIndustryDisposition::Replace ||
            !FindEquipment(P.EquipmentId,Item) || !Item.Actor.Get() || P.Gate.IsNull() ||
            P.BuildRecipe.IsNull() || Seen.Contains(Item.Id))
        { Error=TEXT("Invalid additional placement ")+P.EquipmentId.ToString(); return false; }
        Seen.Add(Item.Id);
    }
    for (const auto& S : A->Settings)
    {
        FIndustryEquipment Equipment;
        if (!FindEquipment(S.EquipmentId,Equipment) || !FMath::IsFinite(S.Speed) ||
            S.Speed<0 || S.Speed>100 || !FMath::IsFinite(S.PowerMW) || (S.PowerMW<0 && S.PowerMW!=-1) ||
            S.PowerMW>1000000 || (!S.Speed && S.PowerMW<0) ||
            !Equipment.Actor.Get() || !Equipment.Actor.Get()->IsChildOf(AIndustryMachine::StaticClass()))
        {
            Error = TEXT("Unsupported machine, speed or MW for ")+S.EquipmentId.ToString();
            return false;
        }
    }
    for (const auto& Job : A->Jobs)
    {
        if (!IndustryPolicy::Scoped(A->Plugin,Job.Id) || !IndustryPolicy::Scoped(A->Plugin,Job.Set) ||
            Job.Equipment.IsEmpty() || Job.Gate.IsNull() || Job.Recipe.IsNull() || Seen.Contains(Job.Id))
        {
            Error = TEXT("Invalid job, class, gate, set or duplicate ID ")+Job.Id.ToString();
            return false;
        }
        Seen.Add(Job.Id);
    }
    for (const auto Set : A->EnabledSets)
        if (!A->Jobs.ContainsByPredicate([Set](const auto& Job){return Job.Set==Set;}))
        { Error = TEXT("Empty enabled set ")+Set.ToString(); return false; }
    return true;
}

bool UIndustryProviderRegistry::Reject(const FString& Message, FString& Error)
{
    Error = Message;
    Errors.AddUnique(Message);
    UE_LOG(LogTemp,Error,TEXT("Factory Industry: %s"),*Message);
    return false;
}

bool UIndustryProviderRegistry::Queue(FName Owner, UIndustryProfileAsset* Asset, EIndustryProfileMode Mode, FString& Error)
{
    Error.Reset();
    if (bClosed) { Error=TEXT("Industry profile collection has closed"); return false; }
    if (!Asset || Owner.IsNone() || Asset->Plugin!=Owner || Mode!=Asset->Mode ||
        !IndustryPolicy::Owned(Owner,Asset->GetOutermost()->GetName()))
        return Reject(Owner.ToString()+TEXT(" is not the declaring owner or used the wrong registration method"),Error);
    if (Asset->Campaign!=UFactoryWorldPlan::StartupSelection()) return true;
    FString Reason;
    if (!Validate(Asset,Reason)) return Reject(Asset->ProfileId.ToString()+TEXT(" / ")+Reason,Error);
    for (const auto& Existing : Requests)
    {
        if (Existing==Asset) return true;
        if (Existing->ProfileId==Asset->ProfileId)
            return Reject(TEXT("Duplicate Industry profile ID ")+Asset->ProfileId.ToString(),Error);
    }
    Requests.Add(Asset);
    return true;
}

bool UIndustryProviderRegistry::RegisterProfile(UGameWorldModule* Source,UIndustryProfileAsset* Asset,FString& Error)
{
    return Queue(IsValid(Source)&&Source->GetWorld()==GetWorld()?Source->GetOwnerModReference():NAME_None,
        Asset,EIndustryProfileMode::Replace,Error);
}

bool UIndustryProviderRegistry::RegisterExtension(UGameWorldModule* Source,UIndustryProfileAsset* Asset,FString& Error)
{
    return Queue(IsValid(Source)&&Source->GetWorld()==GetWorld()?Source->GetOwnerModReference():NAME_None,
        Asset,EIndustryProfileMode::Extend,Error);
}

bool UIndustryProviderRegistry::Collect(UFactoryWorldPlan* Coordinator,FName Owner,FString& Error)
{
    auto& Assets = FModuleManager::LoadModuleChecked<FAssetRegistryModule>("AssetRegistry").Get();
    TArray<FAssetData> Found;
    Assets.GetAssetsByClass(UIndustryProfileAsset::StaticClass()->GetClassPathName(),Found,true);
    for (auto& Data : Found)
    {
        auto* Asset=Cast<UIndustryProfileAsset>(Data.GetAsset());
        if (Asset && Asset->RequestActivation) Queue(Asset->Plugin,Asset,Asset->Mode,Error);
    }
    auto Provider=UFactoryWorldPlan::NativeProvider(Owner,TEXT("FactoryIndustry.Production"));
    FFactoryHandler Handler;
    Handler.Owner=Owner;
    Handler.Id=TEXT("FactoryIndustry.Activate");
    Handler.Prepare=[this](const auto&,FString& Reason){return Prepare(Reason);};
    Handler.Apply=[this](const auto&,FString& Reason){return Commit(Reason);};
    Handler.Undo=[this](const auto&){Undo();};
    auto& Resolve=Provider.Definitions.AddDefaulted_GetRef();
    Resolve.Id=TEXT("FactoryIndustry.Resolve");
    Resolve.Handler=Handler.Id;
    Resolve.bEntry=true;
    return Coordinator->RegisterHandler(MoveTemp(Handler),Error) && Coordinator->RegisterProvider(Provider,Error);
}

bool UIndustryProviderRegistry::Prepare(FString& Error)
{
    if (bClosed)
    {
        if (!Errors.IsEmpty()) { Error=Errors[0]; return false; }
        return !State.Id.IsNone();
    }
    bClosed=true;
    if (!Errors.IsEmpty()) { Error=Errors[0]; return false; }
    Requests.Sort([](const auto& A,const auto& B){return A.ProfileId.LexicalLess(B.ProfileId);});
    // Never write to the cooked manifest. Duplicate requests only once,
    // after collection, and hash their resolved values below.
    for (auto& Request : Requests)
    {
        if (!Request->ReadSettingsPatch) continue;
        auto* Copy=DuplicateObject<UIndustryProfileAsset>(Request.Get(),Request->GetOuter(),MakeUniqueObjectName(
            Request->GetOuter(),UIndustryProfileAsset::StaticClass(),TEXT("RuntimeProfile")));
        Copy->ClearFlags(RF_Public|RF_Standalone);
        Copy->SetFlags(RF_Transient);
        FString Why;
        if (!IndustryPolicy::ReadPatch(*Copy,Why)) return Reject(Request->ProfileId.ToString()+TEXT(" / ")+Why,Error);
        Request=Copy;
    }
    const UIndustryProfileAsset* Base=nullptr;
    for (const auto& A : Requests)
    {
        FString Why;
        if (!Validate(A,Why)) return Reject(A->ProfileId.ToString()+TEXT(" / ")+Why,Error);
        if (A->Mode!=EIndustryProfileMode::Replace) continue;
        if (Base) return Reject(TEXT("Competing replacements ")+Base->ProfileId.ToString()+TEXT(" and ")+A->ProfileId.ToString(),Error);
        Base=A;
    }
    // A consumer may pin its profile in configuration so removing it cannot
    // silently fall back to the default on new worlds.
    FString Required;
    if (GConfig && GConfig->GetString(TEXT("FactoryIndustry.Startup"),TEXT("RequiredProfile"),Required,GGameIni)
        && !Required.IsEmpty() && (!Base || Base->ProfileId!=FName(*Required)))
        return Reject(TEXT("Required Industry replacement missing: ")+Required,Error);
    FIndustryProfileState Next;
    Next.Id=Base?Base->ProfileId:IndustryPolicy::Vanilla;
    Next.Revision=Base?Base->ContentRevision:1;
    Next.Vanilla=!Base;
    TArray<FIndustryJob> Jobs;
    TArray<FIndustryPlacement> Placements;
    TMap<FName,FIndustryMachineSettings> Tuning;
    TMap<UClass*,FName> StagedGates;
    TMap<UClass*,FName> Presets;
    TSet<FName> IDs;
    TSet<UClass*> UniqueRecipes;
    TMap<FName,UClass*> Placed;
    TSet<FName> StockActors;
    TArray<FString> Lines;
    Lines.Add(FString::Printf(TEXT("1.1|%s|%d|grid1-layout2|588266"),*Next.Id.ToString(),Next.Revision));
    if (!Base)
    {
        for (const auto& Role : IndustryNative::Roles)
        {
            auto& P=Placements.AddDefaulted_GetRef();
            P.NativeDescriptor=Role.Descriptor;
            P.EquipmentId=IndustryNative::Full(Role.Key);
            P.Disposition=EIndustryDisposition::Replace;
            Lines.Add(FString(Role.Path)+TEXT("|")+Role.Key);
            StockActors.Add(P.EquipmentId);
        }
    }
    // Resolve the complete set of constructible actors before validating
    // a job from any extension, regardless of plugin load or lexical order.
    for (int32 Pass=0;Pass<2;++Pass)
    for (const auto& Ref : Requests)
    {
        const auto* A=Ref.Get();
        const FString Prefix=A->ProfileId.ToString()+TEXT(" / ");
        if (A!=Base && (A->BaseProfileId!=Next.Id || A->BaseRevision!=Next.Revision ||
            (Base && !Base->AllowedExtensions.Contains(A->ProfileId))))
            return Reject(Prefix+TEXT("wrong base profile, revision or missing extension permission"),Error);
        Lines.Add(FString::Printf(TEXT("%s|%s|%d|%s"),*A->ProviderId.ToString(),*A->ProfileId.ToString(),
            A->ContentRevision,*A->Campaign.ToString()));
        if (!Pass) for (const auto& S : A->Settings)
        {
            FIndustryEquipment Item;
            FindEquipment(S.EquipmentId,Item);
            auto& Dest=Tuning.FindOrAdd(Item.Id);
            Dest.EquipmentId=Item.Id;
            if ((Dest.Speed>0 && S.Speed>0) || (Dest.PowerMW>=0 && S.PowerMW>=0))
                return Reject(Prefix+TEXT("conflicting settings for ")+Item.Id.ToString(),Error);
            if (S.Speed>0) Dest.Speed=S.Speed;
            if (S.PowerMW>=0) Dest.PowerMW=S.PowerMW;
            Lines.Add(FString::Printf(TEXT("%s|%s|%.9g|%.9g"),*Prefix,*Item.Id.ToString(),S.Speed,S.PowerMW));
        }
        const auto Resolve=[&](const TSoftClassPtr<UFGRecipe>& Job,const TSoftClassPtr<UFGSchematic>& Gate)->UClass*
        {
            if (!IndustryPolicy::Owned(A->Plugin,Job.ToString()) || !IndustryPolicy::Owned(A->Plugin,Gate.ToString())) return nullptr;
            auto* Recipe=Job.LoadSynchronous();
            auto* Unlock=Gate.LoadSynchronous();
            if (!Recipe || !Unlock || !IndustryPolicy::Owned(A->Plugin,Recipe->GetPathName()) ||
                !IndustryPolicy::Owned(A->Plugin,Unlock->GetPathName()) || UniqueRecipes.Contains(Recipe)) return nullptr;
            bool Found=false;
            for (auto* Entry : UFGSchematic::GetUnlocks(Unlock))
                if (auto* Grant=Cast<UFGUnlockRecipe>(Entry))
                    Found|=Grant->GetRecipesToUnlock().Contains(Recipe);
            if (!Found) return nullptr;
            UniqueRecipes.Add(Recipe);
            Loaded.AddUnique(Recipe);
            Loaded.AddUnique(Unlock);
            StagedGates.Add(Unlock,A->Plugin);
            Lines.Add(Prefix+Recipe->GetPathName()+TEXT("|")+Unlock->GetPathName());
            return Recipe;
        };
        if (!Pass)
        {
        TArray<FIndustryPlacement> Declared=A->Placements;
        Declared.Append(A->AdditionalBuildings);
        for (const auto& P : Declared)
        {
            Lines.Add(FString::Printf(TEXT("%s|%s|%d"),*P.NativeDescriptor.ToString(),*P.EquipmentId.ToString(),int32(P.Disposition)));
            if (P.Disposition==EIndustryDisposition::Replace)
            {
                auto* Recipe=Resolve(P.BuildRecipe,P.Gate);
                FIndustryEquipment Item;
                FindEquipment(P.EquipmentId,Item);
                if (!Recipe) return Reject(Prefix+TEXT("invalid placement gate ")+P.NativeDescriptor.ToString(),Error);
                const auto& Goods=Recipe->GetDefaultObject<UFGRecipe>()->GetProducts();
                if (Goods.Num()!=1 || Goods[0].Amount!=1 || !Goods[0].ItemClass ||
                    !Goods[0].ItemClass->IsChildOf(UFGBuildingDescriptor::StaticClass()))
                    return Reject(Prefix+TEXT("expected one building descriptor"),Error);
                auto* Type=UFGBuildingDescriptor::GetBuildableClass(Goods[0].ItemClass.Get()).Get();
                if (!Type || !Item.Actor.LoadSynchronous() || !Type->IsChildOf(Item.Actor.Get()) ||
                    Placed.Contains(Item.Id) || StockActors.Contains(Item.Id))
                    return Reject(Prefix+TEXT("unexpected or duplicate building for ")+Item.Id.ToString(),Error);
                const auto Producers=UFGRecipe::GetProducedIn(Recipe);
                if (Producers.IsEmpty()) return Reject(Prefix+TEXT("placement has no build gun"),Error);
                for (auto Producer : Producers)
                {
                    if (!Producer || !Producer->IsChildOf(AFGBuildGun::StaticClass()))
                        return Reject(Prefix+TEXT("placement has a non-build-gun route"),Error);
                    Lines.Add(Recipe->GetPathName()+TEXT("|gun|")+Producer->GetPathName());
                }
                for (const auto& Ingredient : Recipe->GetDefaultObject<UFGRecipe>()->GetIngredients())
                {
                    if (!Ingredient.ItemClass || Ingredient.Amount<=0) return Reject(Prefix+TEXT("invalid placement bill"),Error);
                    Lines.Add(FString::Printf(TEXT("%s|cost|%s|%d"),*Recipe->GetPathName(),*Ingredient.ItemClass->GetPathName(),Ingredient.Amount));
                }
                Placed.Add(Item.Id,Type);
                Lines.Add(Recipe->GetPathName()+TEXT("|build|")+Goods[0].ItemClass->GetPathName()+TEXT("|")+Type->GetPathName());
            }
            Placements.Add(P);
        }
        continue;
        }
        for (const auto& Job : A->Jobs)
        {
            if (!A->EnabledSets.Contains(Job.Set)) continue;
            auto* Type=Resolve(Job.Recipe,Job.Gate);
            if (!Type || IDs.Contains(Job.Id)) return Reject(Prefix+TEXT("invalid recipe owner, gate or duplicate ")+Job.Id.ToString(),Error);
            IDs.Add(Job.Id);
            const auto* Recipe=Type->GetDefaultObject<UFGRecipe>();
            const float Duration=Recipe->GetManufacturingDuration();
            if (!FMath::IsFinite(Duration) || Duration<=0 || Recipe->GetProducts().IsEmpty())
                return Reject(Prefix+Job.Id.ToString()+TEXT(" invalid duration or empty output"),Error);
            FString Bill=FString::Printf(TEXT("%s|%s|%s|%.9g|%.9g"),*Job.Id.ToString(),*Job.Set.ToString(),
                *Job.MotionPreset.ToString(),Duration,Recipe->GetManualManufacturingDuration());
            Bill+=FString::Printf(TEXT("|power|%.9g|%.9g"),Recipe->GetPowerConsumptionConstant(),Recipe->GetPowerConsumptionFactor());
            TSet<UClass*> Routes;
            int32 Need[4]={};
            for (int32 End=0;End<2;++End)
            {
                Bill+=End?TEXT("|out"):TEXT("|in");
                for (const auto& Row : End?Recipe->GetProducts():Recipe->GetIngredients())
                {
                    if (!Row.ItemClass || Row.Amount<1) return Reject(Prefix+TEXT("bad amount in ")+Job.Id.ToString(),Error);
                    auto Form=UFGItemDescriptor::GetForm(Row.ItemClass);
                    if (Form!=EResourceForm::RF_SOLID && Form!=EResourceForm::RF_LIQUID && Form!=EResourceForm::RF_GAS)
                        return Reject(Prefix+TEXT("unsupported item form in ")+Job.Id.ToString(),Error);
                    ++Need[End+(Form==EResourceForm::RF_SOLID?0:2)];
                    Bill+=FString::Printf(TEXT("|%s=%d"),*Row.ItemClass->GetPathName(),Row.Amount);
                }
            }
            for (FName Id : Job.Equipment)
            {
                FIndustryEquipment Item;
                if (!FindEquipment(Id,Item)) return Reject(Prefix+TEXT("missing equipment ")+Id.ToString(),Error);
                const bool Native=StockActors.Contains(Item.Id);
                UClass* Actor=Native?Item.NativeActor.LoadSynchronous():Placed.FindRef(Item.Id);
                if (!Actor || Routes.Contains(Actor) || !UFGRecipe::GetProducedIn(Type).Contains(Actor))
                    return Reject(Prefix+Job.Id.ToString()+TEXT(" inaccessible or duplicate route ")+Id.ToString(),Error);
                Routes.Add(Actor);
                Lines.Add(Job.Id.ToString()+TEXT("|actor|")+Actor->GetPathName());
                int32 Have[4]={};
                for (const auto& Port : Item.Ports) ++Have[int32(Port.Output)+2*int32(Port.Pipe)];
                const auto* Role=IndustryNative::ByDescriptor(Item.NativeDescriptor);
                if (!Actor->IsChildOf(AIndustryHandMachine::StaticClass()))
                    for (int32 Index=0;Index<4;++Index)
                        if (Need[Index]>(Native&&Role?Role->Lanes[Index]:Have[Index]))
                            return Reject(Prefix+Job.Id.ToString()+TEXT(" exceeds available lanes on ")+Id.ToString(),Error);
                Lines.Add(Job.Id.ToString()+TEXT("|")+Item.Id.ToString());
            }
            for (auto Producer : UFGRecipe::GetProducedIn(Type))
                if (!Routes.Contains(Producer.Get())) return Reject(Prefix+Job.Id.ToString()+TEXT(" undeclared producer"),Error);
            Lines.Add(Bill);
            Presets.Add(Type,Job.MotionPreset);
            Jobs.Add(Job);
        }
    }
    // SML follows every recipe reference from a gate. Do not let a gate
    // accidentally unlock jobs from a disabled set.
    for (const auto& Pair : StagedGates)
        for (auto* Entry : UFGSchematic::GetUnlocks(Pair.Key))
        {
            if (auto* Nested=Cast<UFGUnlockSchematic>(Entry))
                for (auto Child : Nested->GetSchematicsToUnlock())
                {
                    if (!Child || !StagedGates.Contains(Child.Get()))
                        return Reject(Pair.Key->GetPathName()+TEXT(" unlocks an undeclared schematic"),Error);
                    Lines.Add(Pair.Key->GetPathName()+TEXT("|gate|")+Child->GetPathName());
                }
            if (auto* Grant=Cast<UFGUnlockRecipe>(Entry))
                for (auto Recipe : Grant->GetRecipesToUnlock())
                    if (!UniqueRecipes.Contains(Recipe.Get()))
                        return Reject(Pair.Key->GetPathName()+TEXT(" unlocks an undeclared or disabled recipe"),Error);
        }
    Lines.Sort();
    const FString Canonical=FString::Join(Lines,TEXT("\n")).ToLower();
    FTCHARToUTF8 Utf8(*Canonical);
    Next.Fingerprint=FMD5::HashBytes(reinterpret_cast<const uint8*>(Utf8.Get()),Utf8.Length());
    ActiveJobs=MoveTemp(Jobs);
    ActivePlacements=MoveTemp(Placements);
    EffectiveSettings=MoveTemp(Tuning);
    Motion=MoveTemp(Presets);
    Gates=MoveTemp(StagedGates);
    State=Next;
    return true;
}

bool UIndustryProviderRegistry::Commit(FString& Error)
{
    if (bApplied) return true;
    if (!Prepare(Error)) return false;
    auto* Registry=GetWorld()->GetSubsystem<UModContentRegistry>();
    if (!Registry) return Reject(TEXT("SML content registry unavailable"),Error);
    // The coordinator may still roll back. Wait for the replicated save
    // identity before publishing any irreversible SML content or settings.
    bArmed=true;
    return true;
}

bool UIndustryProviderRegistry::Activate(const FIndustryProfileState& Saved,FString& Error)
{
    if (!bArmed || Saved.Id.IsNone() || Saved.Id!=State.Id || Saved.Revision!=State.Revision ||
        Saved.Vanilla!=State.Vanilla || Saved.Fingerprint!=State.Fingerprint)
    { Error=TEXT("The world and Industry provider manifests differ"); return false; }
    if (bApplied) return true;
    auto* Registry=GetWorld()->GetSubsystem<UModContentRegistry>();
    if (!Registry) return Reject(TEXT("SML content registry unavailable"),Error);
    Gates.KeySort([](const UClass& A,const UClass& B){return A.GetPathName()<B.GetPathName();});
    for (const auto& Pair : Gates) Registry->RegisterSchematic(Pair.Value,Pair.Key);
    bApplied=true;
    OnProfileReady.Broadcast(State);
    return true;
}

void UIndustryProviderRegistry::Undo()
{
    bArmed=false;
    bApplied=false;
    State={};
    EffectiveSettings.Reset();
    Motion.Reset();
    Gates.Reset();
    Loaded.Reset();
    ActiveJobs.Reset();
    ActivePlacements.Reset();
}

void UIndustryProviderRegistry::Deinitialize()
{
    Undo();
    Requests.Reset();
    OnProfileReady.Clear();
    Super::Deinitialize();
}

FName UIndustryProviderRegistry::GetMotionPreset(UClass* Job) const
{
    return bApplied?Motion.FindRef(Job):NAME_None;
}

bool UIndustryProviderRegistry::GetMachineSettings(FName Id,FIndustryMachineSettings& Settings) const
{
    Settings={};
    if (!bApplied) return false;
    if (!Id.ToString().StartsWith(TEXT("FactoryIndustry.Equipment."))) Id=IndustryNative::Full(*Id.ToString());
    if (const auto* Found=EffectiveSettings.Find(Id)){ Settings=*Found; return true; }
    return false;
}
