#include "IndustryAuditCommandlet.h"
#include "IndustryProviderRegistry.h"
#include "IndustryEquipment.h"
#include "IndustryNativeRoles.h"
#include "IndustryWorkshop.h"
#include "Engine/World.h"
#include "Engine/StaticMesh.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

UIndustryAuditCommandlet::UIndustryAuditCommandlet()
{
    IsClient=false;
    IsServer=false;
    IsEditor=true;
    LogToConsole=true;
}

int32 UIndustryAuditCommandlet::Main(const FString& Params)
{
#if WITH_EDITOR
    // No map load, simulation, content registration, unlock or asset save.
    auto* World=NewObject<UWorld>(GetTransientPackage());
    auto Make=[&](){return NewObject<UIndustryProviderRegistry>(World);};
    auto* Registry=Make();
    FString Error;
    TArray<FString> Results;
    int32 Failures=0;
    auto Test=[&](bool Pass,const FString& Label)
    {
        if (!Pass) ++Failures;
        Results.Add(FString(Pass?TEXT("PASS "):TEXT("FAIL "))+Label);
    };
    Test(Registry->Prepare(Error) && Registry->GetEffectiveProfile().Vanilla &&
        Registry->GetPlacements().Num()==21 && Registry->GetJobs().IsEmpty(),TEXT("fresh native profile with no extra jobs"));
    int32 Ports=0;
    const auto List=Registry->ListEquipment();
    Test(List.Num()==93,TEXT("83 reusable classes and 10 native service roles"));
    for (const auto& Item : List)
    {
        FString Key=Item.Id.ToString();
        Key.RemoveFromStart(TEXT("FactoryIndustry.Equipment."));
        if (Key.StartsWith(TEXT("Native."))) continue;
        Ports+=Item.Ports.Num();
        auto* Type=Item.Actor.Get();
        TArray<UObject*> Components;
        if (Type) Type->GetDefaultObject()->GetDefaultSubobjects(Components);
        bool Body=false;
        int32 Drivers=0;
        for (auto* Obj : Components)
        {
            if (auto* Mesh=Cast<UStaticMeshComponent>(Obj))
            {
                if (Mesh->GetFName()==TEXT("HighwaterBody")) Body=Mesh->GetStaticMesh()!=nullptr;
                if (auto* Motion=Cast<UIndustryMachineMotion>(Mesh))
                    if (Motion->Kind==2) ++Drivers;
            }
        }
        Test(Body && (Drivers==1 || Key.StartsWith(TEXT("Field"))),
            FString::Printf(TEXT("%s ports=%d status drivers=%d"),*Key,Item.Ports.Num(),Drivers));
    }
    Test(Ports==369,FString::Printf(TEXT("factory CDO connection count %d"),Ports));
    for (const auto& Role : IndustryNative::Roles)
    {
        auto* Type=LoadClass<AFGBuildable>(nullptr,Role.Path);
        Test(Type!=nullptr,FString(TEXT("stock class "))+Role.Descriptor);
        FIndustryEquipment Item;
        Test(Registry->FindEquipment(Role.Key,Item) && Item.NativeDescriptor==Role.Descriptor,
            FString(TEXT("mapping "))+Role.Key);
    }
    auto Manifest=[](const TCHAR* Plugin, const TCHAR* Profile)
    {
        auto* Package=CreatePackage(*(FString(TEXT("/"))+Plugin+TEXT("/Tests/Manifest")));
        auto* A=NewObject<UIndustryProfileAsset>(Package,NAME_None,RF_Transient);
        A->Plugin=Plugin;
        A->ProviderId=FName(*(FString(Plugin)+TEXT(".Provider")));
        A->ProfileId=Profile;
        for (const auto& Role : IndustryNative::Roles)
        {
            auto& P=A->Placements.AddDefaulted_GetRef();
            P.NativeDescriptor=Role.Descriptor;
            P.Disposition=EIndustryDisposition::Suppress;
        }
        return A;
    };
    auto* Asset=Manifest(TEXT("MillTest"),TEXT("MillTest.Profile.Custom"));
    auto* Consumer=Make();
    auto& Tune=Asset->Settings.AddDefaulted_GetRef();
    Tune.EquipmentId=TEXT("Toolbench");
    Tune.PowerMW=9;
    Tune.Speed=.75f;
    Test(Consumer->Queue(Asset->Plugin,Asset,Asset->Mode,Error) &&
        Consumer->Queue(Asset->Plugin,Asset,Asset->Mode,Error) && Consumer->Requests.Num()==1 &&
        Consumer->Prepare(Error) && !Consumer->GetEffectiveProfile().Vanilla &&
        Consumer->GetEffectiveProfile().Id==Asset->ProfileId && Consumer->GetJobs().IsEmpty() &&
        Consumer->EffectiveSettings.FindRef(IndustryNative::Full(TEXT("Toolbench"))).PowerMW==9,
        TEXT("explicit independent replacement, idempotent registration, tuning and empty defaults"));
    Test(!Consumer->Queue(Asset->Plugin,Asset,Asset->Mode,Error),TEXT("late registration rejected"));
    Asset->Placements.Pop();
    Test(!Consumer->Validate(Asset,Error),TEXT("incomplete mapping rejected"));
    const FIndustryPlacement Duplicate=Asset->Placements[0];
    Asset->Placements.Add(Duplicate);
    Test(!Consumer->Validate(Asset,Error),TEXT("duplicate role rejected"));
    auto* Passive=Manifest(TEXT("NeutralTest"),TEXT("NeutralTest.Profile.Passive"));
    Passive->Campaign=TEXT("NeutralTest.Campaign");
    auto* Other=Make();
    Test(Other->Queue(Passive->Plugin,Passive,Passive->Mode,Error) && Other->Prepare(Error) &&
        Other->GetEffectiveProfile().Vanilla,TEXT("unrelated campaign does not override defaults"));
    const auto Output=FPaths::ProjectSavedDir()/TEXT("IndustryAudit.txt");
    if (!FFileHelper::SaveStringArrayToFile(Results,*Output)) return 2;
    UE_LOG(LogTemp,Display,TEXT("Industry audit: %d assertions, %d failures. %s"),Results.Num(),Failures,*Output);
    return Failures?1:0;
#else
    return 2;
#endif
}
