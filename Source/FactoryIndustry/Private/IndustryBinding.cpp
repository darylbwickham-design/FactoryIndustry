#include "IndustryBinding.h"
#include "IndustryFitting.h"
#include "Buildables/FGBuildableWire.h"
#include "Hologram/FGBuildableHologram.h"
#include "IndustryEquipment.h"
#include "IndustryNativeRoles.h"
#include "IndustryProviderRegistry.h"
#include "FGFactoryConnectionComponent.h"
#include "FGPipeConnectionComponent.h"
#include "FGGameMode.h"
#include "FGSaveSession.h"
#include "FGRecipe.h"
#include "FGRecipeManager.h"
#include "Engine/StaticMesh.h"
#include "EngineUtils.h"
#include "Components/BoxComponent.h"
#include "GameFramework/PlayerController.h"
#include "FGAttachmentPoint.h"
#include "FGAttachmentPointComponent.h"
#include "FGLadderComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Net/UnrealNetwork.h"
#include "TimerManager.h"

void InstallIndustryPaint(AFGBuildable* Building,EIndustryFrame Kind,FName Id);
void ApplyIndustryPaint(AFGBuildable* Building,const FFactoryCustomizationData& Data,EIndustryFrame Kind,FName Id);

namespace IndustryNative
{
    struct FDrive
    {
        const TCHAR *Key, *Mesh;
        FVector Pivot,Axis;
        double RPM,Stroke;
        FVector Pillar;
    };
    static const FDrive Drives[]={
#include "IndustryNativeDrives.inl"
    };
    static const FRole* Match(AActor* Actor)
    {
        auto* Hologram=Cast<AFGHologram>(Actor);
        UClass* Type=Hologram?Hologram->GetBuildClass().Get():Actor->GetClass();
        if (!Type) return nullptr;
        const FString ClassPath=Type->GetPathName();
        for (const auto& Role : Roles)
            if (ClassPath==Role.Path) return &Role;
        return nullptr;
    }
    static UStaticMesh* Shape(const FString& Key)
    {
        const FString Path=FString::Printf(TEXT("/FactoryIndustry/Works/%s.%s"),*Key,*Key);
        return LoadObject<UStaticMesh>(nullptr,*Path);
    }

    // Form pointers to the protected SDK methods from a derived scope. They
    // are invoked on the real hologram, never on a downcast or another actor.
    // SetupComponent supplies the native depth pass, materials and slot rules.
    struct FPlacementAccess : AFGBuildableHologram
    {
        static UStaticMeshComponent* Add(AFGBuildableHologram* Preview,USceneComponent* Parent,
            UStaticMesh* Mesh,const FVector& Location)
        {
            // Only the rigid shell is needed here, even for a moving part.
            // Never run a production driver or create a second snap socket.
            auto* Model=NewObject<UStaticMeshComponent>(Preview,NAME_None,RF_Transient);
            Model->SetStaticMesh(Mesh);
            Model->SetRelativeLocation(Location);
            Model->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Model->SetGenerateOverlapEvents(false);
            Model->SetCanEverAffectNavigation(false);
            Model->SetCastShadow(false);
            Model->SetMobility(EComponentMobility::Movable);
            const FName Name=MakeUniqueObjectName(Preview,UStaticMeshComponent::StaticClass(),TEXT("IndustryPreview"));
            auto Setup=&FPlacementAccess::SetupComponent;
            auto* Part=Cast<UStaticMeshComponent>((Preview->*Setup)(Parent,Model,Name,NAME_None));
            if (Part!=Model) Model->DestroyComponent();
            if (!Part) return nullptr;
            Part->ComponentTags.AddUnique(TEXT("IndustryDetail"));
            Part->SetCastShadow(false);
            Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Part->SetRelativeLocation(Location);
            if (!Part->IsRegistered()) Part->RegisterComponent();
            return Part;
        }

        static void Guide(AFGBuildableHologram* Preview,USceneComponent* Socket)
        {
            // Recreate the native markers after moving the socket, including
            // on classes whose original markers attach to the root instead.
            TArray<UStaticMeshComponent*> Guides;
            if (auto* Belt=Cast<UFGFactoryConnectionComponent>(Socket))
                Guides=(Preview->*(&FPlacementAccess::SetupFactoryConnectionMesh))(Belt,true,true,Socket);
            else if (auto* Pipe=Cast<UFGPipeConnectionComponent>(Socket))
                Guides=(Preview->*(&FPlacementAccess::SetupPipeConnectionMesh))(Pipe,true,true,Socket);
            else if (auto* Power=Cast<UFGPowerConnectionComponent>(Socket))
                Guides=(Preview->*(&FPlacementAccess::SetupPowerConnectionMesh))(Power,Socket);
            for (auto* Part : Guides)
                if (Part && !Part->IsRegistered()) Part->RegisterComponent();
        }

        static void Refresh(AFGBuildableHologram* Preview)
        {
            // BeginPlay already applied the initial stencil to the stock
            // components. Reapply it once after creating all replacement parts.
            auto Apply=&FPlacementAccess::SetMaterialState;
            (Preview->*Apply)(Preview->GetHologramMaterialState());
        }
    };


    // The stock actor can already have submitted its decoration before the
    // profile is applied (notably on save load). Return those handles via
    // the game-thread API. A later RegisterActor is filtered by the same tag.
    static void RetireStockMasks(AFGBuildable* Building)
    {
        if (Building->GetNetMode()==NM_DedicatedServer) return;
        const auto Plan=InspectMasks(Building);
        if (Plan.OnlyFog())
        {
            Building->Tags.AddUnique(MaskTag);
            if (!Building->mPoolHandles.IsEmpty())
            {
                auto Handles=MoveTemp(Building->mPoolHandles);
                FFGBackgroundThread::RemoveHandles(Handles,Building->GetActorLocation(),Building->GetWorld());
            }
        }
        // Some models (Constructor) also store input planes in shared sparse
        // data. Never edit a vanilla default, its decoration or its children.
        auto* Original=Building->GetBuildableSparseData();
        if (Original && !Original->mFogPlaneLocations.IsEmpty())
        {
            auto* Field=FindFProperty<FObjectPropertyBase>(AFGBuildable::StaticClass(),TEXT("mBuildableSparseDataCDO"));
            if (Field && Field->GetObjectPropertyValue_InContainer(Building)==Original)
                Field->SetObjectPropertyValue_InContainer(Building,WithoutFog(Building,Original));
        }
    }

    // Save-loaded wires can already have rendered their cached stock endpoints.
    // Rebuild the display span through the game's wire helpers. Never disconnect
    // a circuit, change a saved cost/length or move an unrelated wire endpoint.
    static void RefreshWire(AFGBuildableWire* Wire)
    {
        if (!IsValid(Wire) || Wire->GetNetMode()==NM_DedicatedServer) return;
        auto* First=Wire->GetConnection(0);
        auto* Second=Wire->GetConnection(1);
        if (!IsValid(First) || !IsValid(Second)) return;
        auto Fitted=[](const UFGCircuitConnectionComponent* Connection)
        {
            return Connection->ComponentHasTag(TEXT("IndustryPowerTerminal"));
        };
        if (!Fitted(First) && !Fitted(Second)) return;
        const auto& Existing=Wire->GetWireInstances();
        if (Existing.IsEmpty()) return;
        TArray<FWireInstance> Spans;
        AFGBuildableWire::CreateWireInstancesBetweenConnections(Spans,First,Second,Wire->GetActorTransform());
        if (Spans.Num()!=Existing.Num()) return;
        for (int32 I=0;I<Spans.Num();++I)
        {
            Spans[I].WireMesh=Existing[I].WireMesh;
            if (IsValid(Spans[I].WireMesh)) AFGBuildableWire::UpdateWireInstanceMesh(Spans[I]);
        }
    }

    static void QueueWire(AFGBuildableWire* Wire)
    {
        if (!IsValid(Wire) || Wire->GetNetMode()==NM_DedicatedServer) return;
        Wire->GetWorldTimerManager().SetTimerForNextTick(FTimerDelegate::CreateWeakLambda(Wire,
            [Wire](){RefreshWire(Wire);}));
    }

    static void FitPower(UFGPowerConnectionComponent* Socket,const FTransform& Frame,const FVector& Local)
    {
        if (!IsValid(Socket) || Socket->IsHidden()) return;
        PlaceTerminal(Socket,Frame,Local);
        TArray<AFGBuildableWire*> Attached;
        Socket->GetWires(Attached);
        for (auto* Wire : Attached) QueueWire(Wire);
    }

    static UStaticMeshComponent* Mount(AActor* Actor,USceneComponent* Parent,UStaticMesh* Mesh,
        const FVector& Location,bool Collision=false)
    {
        if (!Mesh) return nullptr;
        if (auto* Preview=Cast<AFGBuildableHologram>(Actor))
            return FPlacementAccess::Add(Preview,Parent,Mesh,Location);
        auto* Part=NewObject<UStaticMeshComponent>(Actor,NAME_None,RF_Transient);
        Part->SetMobility(EComponentMobility::Movable);
        Part->SetStaticMesh(Mesh);
        Part->SetupAttachment(Parent);
        Part->ComponentTags.AddUnique(TEXT("IndustryDetail"));
        Part->SetRelativeLocation(Location);
        Part->SetGenerateOverlapEvents(false);
        Part->SetCanEverAffectNavigation(false);
        if (Collision) Part->SetCollisionProfileName(TEXT("BlockAll"));
        else Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->RegisterComponent();
        return Part;
    }
    static int32 Lane(USceneComponent* Socket)
    {
        if (auto* Belt=Cast<UFGFactoryConnectionComponent>(Socket))
        {
            if (Belt->GetDirection()==EFactoryConnectionDirection::FCD_INPUT) return 0;
            if (Belt->GetDirection()==EFactoryConnectionDirection::FCD_OUTPUT) return 1;
        }
        if (auto* Pipe=Cast<UFGPipeConnectionComponent>(Socket))
        {
            if (Pipe->GetPipeConnectionType()==EPipeConnectionType::PCT_CONSUMER) return 2;
            if (Pipe->GetPipeConnectionType()==EPipeConnectionType::PCT_PRODUCER) return 3;
        }
        return INDEX_NONE;
    }
    // The receiving actor owns all cloned ladders. Native sign, train and
    // unrelated decoration attachments keep their original type and owner.
    static void TransferAccess(AFGBuildable* Building,USceneComponent* Frame,const TArray<UObject*>& Templates,
        const TInlineComponentArray<USceneComponent*>& Existing,FName Key,bool HasSource)
    {
        auto* Table=FindFProperty<FArrayProperty>(AFGBuildable::StaticClass(),TEXT("mAttachmentPoints"));
        auto* Inner=Table?CastField<FStructProperty>(Table->Inner):nullptr;
        auto* Walkway=LoadClass<UFGAttachmentPointType>(nullptr,
            TEXT("/Game/FactoryGame/Buildable/-Shared/AttachmentPointTypes/APT_Walkway.APT_Walkway_C"));
        if (!Walkway || !Inner || Inner->Struct!=FFGAttachmentPoint::StaticStruct()) return;
        TArray<FFGAttachmentPoint> Docks;
        TArray<UFGLadderComponent*> Ladders;
        for (auto* Template : Templates)
        {
            if (auto* Ladder=Cast<UFGLadderComponent>(Template)) Ladders.Add(Ladder);
            if (auto* P=Cast<UFGAttachmentPointComponent>(Template))
            {
                if (P->GetAttachmentPointUsage()!=EAttachmentPointUsage::EAPU_BuildableOnly) continue;
                auto Point=P->CreateAttachmentPoint(Building);
                if (Point.Type!=Walkway) continue;
                Point.RelativeTransform=P->GetRelativeTransform();
                Point.Owner=Building;
                Docks.Add(Point);
            }
        }
        if (HasSource && Ladders.IsEmpty()!=Docks.IsEmpty()) return;
        // Standalone heavy plant has direct ground, stair or walkway
        // access. Leave the snap plane clear of the guide rails.
        if (!HasSource)
        {
            auto Dock=[&](double X,double Y,double Z,double Yaw)
            {
                FFGAttachmentPoint Point;
                Point.Type=Walkway;
                Point.Owner=Building;
                Point.RelativeTransform=FTransform(FRotator(0,Yaw,0),FVector(X,Y,Z));
                Docks.Add(Point);
            };
            if (Key==TEXT("Native.GeneratorCoal")) Dock(446.5,398,421,0);
            if (Key==TEXT("Native.GeneratorNuclear")) Dock(-1352,80,375,180);
            if (Key==TEXT("Native.GeneratorGeoThermal")) Dock(0,-817.5,400,-90);
            if (Key==TEXT("Native.WaterPump")) Dock(0,1090,400,90);
        }
        auto& Points=*Table->ContainerPtrToValuePtr<TArray<FFGAttachmentPoint>>(Building);
        Points.RemoveAll([Walkway](const FFGAttachmentPoint& P){return P.Type==Walkway;});
        for (const auto& Dock : Docks)
            if (!Points.ContainsByPredicate([&](const auto& P){return P.Type==Dock.Type && P.RelativeTransform.Equals(Dock.RelativeTransform);}))
                Points.Add(Dock);
        if (!Docks.IsEmpty())
            if (auto* Show=FindFProperty<FBoolProperty>(Building->GetClass(),TEXT("mShouldShowAttachmentPointVisuals")))
                Show->SetPropertyValue_InContainer(Building,true);
        for (auto* Old : Existing)
            if (auto* Ladder=Cast<UFGLadderComponent>(Old))
            {
                Ladder->SetGenerateOverlapEvents(false);
                Ladder->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            }
        for (auto* Template : Ladders)
        {
            auto* Ladder=NewObject<UFGLadderComponent>(Building,NAME_None,RF_Transient);
            Ladder->SetupAttachment(Frame);
            Ladder->SetMobility(Frame->Mobility);
            Ladder->SetRelativeTransform(Template->GetRelativeTransform());
            Ladder->SetBoxExtent(Template->GetUnscaledBoxExtent(),false);
            Ladder->mClimbableLookAngle=Template->mClimbableLookAngle;
            Ladder->mEndClimbingLookAngle=Template->mEndClimbingLookAngle;
            Ladder->SetCanEverAffectNavigation(false);
            Ladder->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Ladder->SetCollisionResponseToAllChannels(ECR_Ignore);
            Ladder->SetCollisionResponseToChannel(ECC_Pawn,ECR_Overlap);
            Ladder->SetGenerateOverlapEvents(true);
            Ladder->RegisterComponent();
        }
    }
}

AIndustryBinding::AIndustryBinding()
{
    ReplicationPolicy=ESubsystemReplicationPolicy::SpawnOnServer_Replicate;
    bAlwaysRelevant=true;
}
void AIndustryBinding::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(AIndustryBinding,Saved);
}
void AIndustryBinding::Init()
{
    Super::Init();
    StartForWorld();
}
void AIndustryBinding::BeginPlay()
{
    Super::BeginPlay();
    // Save session and replicated state can arrive after subsystem init.
    if (!SpawnHandle.IsValid() && Placements.IsEmpty()) StartForWorld();
}
void AIndustryBinding::StartForWorld()
{
    const auto* Registry=GetWorld()->GetSubsystem<UIndustryProviderRegistry>();
    if (!Registry || Registry->GetEffectiveProfile().Id.IsNone()) return;
    if (HasAuthority() && Saved.Id.IsNone())
    {
        // SML dispatches Init after loading a matching named subsystem, or
        // spawns one for a fresh install. Never migrate an unmarked save.
        const auto* Session=UFGSaveSession::Get(GetWorld());
        const auto* Mode=GetWorld()->GetAuthGameMode<AFGGameMode>();
        if (!Session || !Mode || Mode->GetLoadData().IsValidLoad || GetWorld()->URL.HasOption(AFGGameMode::LoadGameOption) ||
            Session->GetLoadedSaveHeader().SaveDateTime.GetTicks()>0) return;
        Saved=Registry->GetEffectiveProfile();
    }
    OnRep_Binding();
}
void AIndustryBinding::OnRep_Binding()
{
    if (Saved.Id.IsNone() || SpawnHandle.IsValid()) return;
    auto* Registry=GetWorld()->GetSubsystem<UIndustryProviderRegistry>();
    if (!Registry) return;
    const auto Local=Registry->GetEffectiveProfile();
    if (Local.Id.IsNone()) return;
    if (Local.Id!=Saved.Id || Local.Revision!=Saved.Revision || Local.Fingerprint!=Saved.Fingerprint ||
        Local.Vanilla!=Saved.Vanilla)
    {
        UE_LOG(LogTemp,Error,TEXT("Industry profile mismatch: saved %s (%s), local %s (%s). No presentation installed."),
            *Saved.Id.ToString(),*Saved.Fingerprint,*Local.Id.ToString(),*Local.Fingerprint);
        if (!HasAuthority())
            if (auto* PC=GetWorld()->GetFirstPlayerController())
                PC->ClientReturnToMainMenuWithTextReason(FText::FromString(TEXT("Factory Industry profile differs from the server.")));
        return;
    }
    FString Error;
    if (!Registry->Activate(Saved,Error))
    {
        UE_LOG(LogTemp,Error,TEXT("Industry profile activation failed: %s"),*Error);
        return;
    }
    for (TActorIterator<AIndustryMachine> It(GetWorld());It;++It) It->RefreshIndustrySettings();
    if (!Registry->UsesVanilla())
    {
        if (HasAuthority())
        {
            Placements=Registry->GetPlacements();
            GetWorldTimerManager().SetTimerForNextTick(this,&AIndustryBinding::ReconcilePlacements);
        }
        return;
    }
    SpawnHandle=GetWorld()->AddOnActorSpawnedHandler(FOnActorSpawned::FDelegate::CreateUObject(this,&AIndustryBinding::QueueActor));
    for (TActorIterator<AFGBuildable> It(GetWorld());It;++It) QueueActor(*It);
    for (TActorIterator<AFGHologram> It(GetWorld());It;++It) QueueActor(*It);
}
bool AIndustryBinding::Suppresses(TSubclassOf<UFGRecipe> Recipe) const
{
    if (!Recipe) return false;
    // Check the full stock descriptor path from the approved role. Other
    // mods may legitimately use the same local class name.
    for (const auto& P : Placements)
    {
        if (P.Disposition==EIndustryDisposition::KeepNative) continue;
        const auto* Match=IndustryNative::ByDescriptor(P.NativeDescriptor);
        if (!Match || Recipe->GetFName()!=Match->Recipe) continue;
        const auto& Products=Recipe.GetDefaultObject()->GetProducts();
        if (Products.Num()!=1 || !Products[0].ItemClass) continue;
        const FString Stem=P.NativeDescriptor.ToString().LeftChop(2);
        const FString Directory=FPackageName::GetLongPackagePath(FString(Match->Path));
        if (Products[0].ItemClass->GetPathName()==Directory+TEXT("/")+Stem+TEXT(".")+P.NativeDescriptor.ToString())
            return true;
    }
    return false;
}
void AIndustryBinding::OnRecipeAvailable(TSubclassOf<UFGRecipe> Recipe)
{
    if (HasAuthority() && !bReconcilePending && Suppresses(Recipe))
    {
        bReconcilePending=true;
        // Never mutate the manager's available array inside its add loop.
        GetWorldTimerManager().SetTimerForNextTick(this,&AIndustryBinding::ReconcilePlacements);
    }
}
void AIndustryBinding::ReconcilePlacements()
{
    bReconcilePending=false;
    if (!HasAuthority()) return;
    auto* Manager=AFGRecipeManager::Get(GetWorld());
    if (!Manager)
    {
        UE_LOG(LogTemp,Error,TEXT("Industry could not bind the placement manager"));
        return;
    }
    Manager->mOnRecipeAvailable.AddUniqueDynamic(this,&AIndustryBinding::OnRecipeAvailable);
    TArray<TSubclassOf<UFGRecipe>> Hide;
    for (auto Recipe : Manager->GetAllAvailableRecipes())
        if (Suppresses(Recipe)) Hide.AddUnique(Recipe);
    if (!Hide.IsEmpty()) Manager->RemoveAvailableRecipes(Hide);
}
void AIndustryBinding::EndPlay(const EEndPlayReason::Type Reason)
{
    if (HasAuthority() && !Placements.IsEmpty())
        if (auto* Manager=AFGRecipeManager::Get(GetWorld()))
            Manager->mOnRecipeAvailable.RemoveDynamic(this,&AIndustryBinding::OnRecipeAvailable);
    if (SpawnHandle.IsValid()) GetWorld()->RemoveOnActorSpawnedHandler(SpawnHandle);
    SpawnHandle.Reset();
    Super::EndPlay(Reason);
}
void AIndustryBinding::QueueActor(AActor* Actor)
{
    if (!Actor || (!Actor->IsA<AFGHologram>() && !Actor->IsA<AFGBuildable>())) return;
    if (auto* Wire=Cast<AFGBuildableWire>(Actor))
    {
        // At world load only queue existing spans touching a mapped machine.
        // Newly constructed spans already use the relocated sockets.
        for (int32 End=0;End<2;++End)
            if (auto* Port=Wire->GetConnection(End); IsValid(Port) && Port->GetOwner() && IndustryNative::Match(Port->GetOwner()))
            {
                IndustryNative::QueueWire(Wire);
                break;
            }
        return;
    }
    // A deferred actor can be initialized before its native BeginPlay sets
    // up connection markers and pooled decorations. FitPreview also runs
    // immediately after native BeginPlay for the very first snap query.
    if (Actor->HasActorBegunPlay() && Actor->GetRootComponent() && IndustryNative::Match(Actor))
    {
        Attach(Actor);
        return;
    }
    if (!Actor->IsA<AFGHologram>() && !IndustryNative::Match(Actor)) return;
    GetWorldTimerManager().SetTimerForNextTick(FTimerDelegate::CreateWeakLambda(this,
        [this,Weak=TWeakObjectPtr<AActor>(Actor)]{ if (Weak.IsValid()) Attach(Weak.Get()); }));
}
void AIndustryBinding::Attach(AActor* Actor)
{
    if (Actor->FindComponentByClass<UIndustryPresentation>() || !Actor->GetRootComponent()) return;
    const auto* Matched=IndustryNative::Match(Actor);
    if (!Matched) return;
    auto* View=NewObject<UIndustryPresentation>(Actor,NAME_None,RF_Transient);
    View->Bind(Actor,Matched->Descriptor);
}
UIndustryPresentation::UIndustryPresentation()
{
    PrimaryComponentTick.bCanEverTick=true;
    PrimaryComponentTick.bAllowTickOnDedicatedServer=false;
    PrimaryComponentTick.TickGroup=TG_PostPhysics;
}

void UIndustryPresentation::FitPreview(AFGBuildableHologram* Actor)
{
    // The initial snap query can occur immediately after BeginPlay, before
    // the deferred-spawn fallback. Never attach in an unbound loaded save.
    if (!IsValid(Actor) || !Actor->GetWorld() || !Actor->GetRootComponent()) return;
    const auto* Registry=Actor->GetWorld()->GetSubsystem<UIndustryProviderRegistry>();
    if (!Registry || !Registry->UsesVanilla() || Actor->FindComponentByClass<UIndustryPresentation>()) return;
    const auto* Role=IndustryNative::Match(Actor);
    if (Role) NewObject<UIndustryPresentation>(Actor,NAME_None,RF_Transient)->Bind(Actor,Role->Descriptor);
}

void UIndustryPresentation::Bind(AActor* Actor,FName Descriptor)
{
    using namespace IndustryNative;
    const auto* Role=ByDescriptor(Descriptor);
    if (!Role) return;
    Key=Role->Key;
    auto* Building=Cast<AFGBuildable>(Actor);
    auto* Root=Actor->GetRootComponent();
    const bool Render=Actor->GetNetMode()!=NM_DedicatedServer;
    auto* SourceClass=FindIndustryEquipment(Key);
    auto* Source=SourceClass?SourceClass->GetDefaultObject<AIndustryMachine>():nullptr;
    const auto* Drive=Algo::FindByPredicate(Drives,[this](const auto& D){return D.Key==Key;});
    UStaticMesh* Body=nullptr;
    UStaticMesh* Moving=nullptr;
    TArray<UObject*> Templates;
    if (Source)
    {
        Source->GetDefaultSubobjects(Templates);
        for (auto* Object : Templates)
            if (Object->GetFName()==TEXT("HighwaterBody"))
                Body=CastChecked<UStaticMeshComponent>(Object)->GetStaticMesh();
    }
    else if (Drive)
    {
        Body=Shape(Drive->Mesh);
        if (Render) Moving=Shape(FString(Drive->Mesh)+TEXT("_Drive"));
        if (Render && !Moving) return;
    }
    if (!Body) return;
    TInlineComponentArray<USceneComponent*> Existing(Actor);
    TArray<USceneComponent*> Native[4],Authored[4];
    for (auto* Part : Existing)
    {
        int32 Index=Lane(Part);
        if (Index!=INDEX_NONE) Native[Index].Add(Part);
    }
    for (auto* Object : Templates)
    {
        auto* Part=Cast<USceneComponent>(Object);
        int32 Index=Lane(Part);
        if (Index!=INDEX_NONE) Authored[Index].Add(Part);
    }
    auto ByName=[](const USceneComponent& A,const USceneComponent& B){return A.GetFName().LexicalLess(B.GetFName());};
    {
        for (int32 J=0;J<4;++J)
        {
            if (Native[J].Num()!=Role->Lanes[J] || (Source && Authored[J].Num()<Native[J].Num()))
            {
                UE_LOG(LogTemp,Error,TEXT("Industry %s lane %d: expected %d, found %d. Keeping stock geometry."),
                    *Key.ToString(),J,Role->Lanes[J],Native[J].Num());
                return;
            }
            Native[J].Sort(ByName);
            Authored[J].Sort(ByName);
            // A connected endpoint in a save is authoritative. Never move it
            // or partially convert its neighbours on a mismatched layout.
            if (Source && Building) for (int32 I=0;I<Native[J].Num();++I)
            {
                auto* Port=Native[J][I];
                auto* Belt=Cast<UFGFactoryConnectionComponent>(Port);
                const bool Connected=Belt?Belt->IsConnected():CastChecked<UFGPipeConnectionComponent>(Port)->IsConnected();
                const auto Wanted=Authored[J][I]->GetRelativeTransform()*Root->GetComponentTransform();
                if (Connected && !Port->GetComponentTransform().Equals(Wanted,.01))
                {
                    UE_LOG(LogTemp,Warning,TEXT("Industry kept %s unchanged because %s is already connected"),*Actor->GetName(),*Port->GetName());
                    return;
                }
            }
        }
    }
    if (Building && Source)
    {
        FIndustryMachineSettings Settings;
        auto* Registry=GetWorld()->GetSubsystem<UIndustryProviderRegistry>();
        if (Registry && Registry->GetMachineSettings(Key,Settings))
        {
            if (Settings.Speed>0)
                if (auto* SpeedField=FindFProperty<FFloatProperty>(Building->GetClass(),TEXT("mManufacturingSpeed")))
                    SpeedField->SetPropertyValue_InContainer(Building,Settings.Speed);
            if (Settings.PowerMW>=0)
                if (auto* PowerField=FindFProperty<FFloatProperty>(Building->GetClass(),TEXT("mPowerConsumption")))
                    PowerField->SetPropertyValue_InContainer(Building,Settings.PowerMW);
        }
    }
    auto* Preview=Cast<AFGBuildableHologram>(Actor);
    if (!Building && !Preview) return;
    // Check native hologram setup before suppressing its original body.
    auto* Frame=Mount(Actor,Root,Body,FVector::ZeroVector,Building!=nullptr);
    if (!Frame) return;
    for (auto* Part : Existing)
        if (auto* Mesh=Cast<UMeshComponent>(Part))
        {
            if (Lane(Part)!=INDEX_NONE) continue;
            // A hidden stock component must not keep writing the old silhouette.
            if (Preview) Mesh->SetRenderCustomDepth(false);
            Mesh->SetHiddenInGame(true,false);
            if (Building) Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        }
    if (Building)
    {
        RetireStockMasks(Building);
        Building->Internal_CallRemoveInstances();
        if (Source)
        {
            TArray<FFGClearanceData> Bounds;
            Source->GetClearanceData_Implementation(Bounds);
            if (!Bounds.IsEmpty()) { Building->ResetClearanceData(); Building->AddClearanceData(Bounds); }
        }
    }
    else if (Source)
    {
        // Holograms copy the build class clearance into a private local
        // array. Keep the stock class default intact for other worlds.
        if (auto* Data=FindFProperty<FArrayProperty>(AFGHologram::StaticClass(),TEXT("mClearanceData")))
        {
            const auto* Element=CastField<FStructProperty>(Data->Inner);
            if (Element && Element->Struct==FFGClearanceData::StaticStruct())
            {
                TArray<FFGClearanceData> Bounds;
                Source->GetClearanceData_Implementation(Bounds);
                if (!Bounds.IsEmpty())
                {
                    FBox Union(EForceInit::ForceInit);
                    for (const auto& V : Bounds) Union+=V.GetTransformedClearanceBox();
                    *Data->ContainerPtrToValuePtr<TArray<FFGClearanceData>>(Actor)=MoveTemp(Bounds);
                    if (auto* Detector=CastChecked<AFGHologram>(Actor)->GetClearanceDetector(); Detector && Union.IsValid)
                    {
                        Detector->SetRelativeLocation(Union.GetCenter());
                        Detector->SetBoxExtent(Union.GetExtent(),true);
                    }
                }
            }
        }
    }
    // The deck is load-bearing on the server too. Only holograms omit collision.
    for (auto* Object : Templates)
    {
        if (Object->GetFName()!=TEXT("AccessExtension")) continue;
        auto* Detail=CastChecked<UStaticMeshComponent>(Object);
        Mount(Actor,Frame,Detail->GetStaticMesh(),Detail->GetRelativeLocation(),Building!=nullptr);
    }
    if (Building) TransferAccess(Building,Frame,Templates,Existing,Key,Source!=nullptr);
    FVector Terminal;
    if (PowerAnchor(Key,Templates,Terminal))
    {
        for (auto* Object : Existing)
            if (auto* Power=Cast<UFGPowerConnectionComponent>(Object))
                if (!Power->IsHidden())
                {
                    FitPower(Power,Frame->GetComponentTransform(),Terminal);
                    if (Preview && Render) FPlacementAccess::Guide(Preview,Power);
                }
    }
    for (int32 J=0;J<4;++J)
    {
        for (int32 I=0;I<Native[J].Num();++I)
        {
            auto* Socket=Native[J][I];
            if (Source)
            {
                if (auto* Belt=Cast<UFGFactoryConnectionComponent>(Socket))
                    Belt->SetConnectorClearance(CastChecked<UFGFactoryConnectionComponent>(Authored[J][I])->GetConnectorClearance());
                if (auto* Pipe=Cast<UFGPipeConnectionComponent>(Socket))
                    Pipe->SetConnectorClearance(CastChecked<UFGPipeConnectionComponent>(Authored[J][I])->GetConnectorClearance());
                const auto Transform=Authored[J][I]->GetRelativeTransform()*Root->GetComponentTransform();
                if (!Socket->GetComponentTransform().Equals(Transform))
                {
                    const auto Mobility=Socket->Mobility;
                    if (Mobility==EComponentMobility::Static) Socket->SetMobility(EComponentMobility::Movable);
                    Socket->SetWorldTransform(Transform);
                    if (Mobility==EComponentMobility::Static) Socket->SetMobility(Mobility);
                }
            }
            if (!Render) continue;
            if (Preview)
            {
                FPlacementAccess::Guide(Preview,Socket);
                continue;
            }
            const bool Pipe=J>=2,Output=J%2!=0;
            const auto Local=Source ? Authored[J][I]->GetRelativeTransform() :
                Socket->GetComponentTransform().GetRelativeTransform(Frame->GetComponentTransform());
            const auto Pose=TrimPose(Local,Pipe,Source!=nullptr);
            auto Trim=[&](const TCHAR* Name){
                auto* Detail=Mount(Actor,Frame,LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(Name)),Pose.GetLocation());
                if (Detail)
                {
                    Detail->SetRelativeRotation(Pose.GetRotation());
                    Detail->SetCastShadow(false);
                }
                return Detail;
            };
            if (Pipe || Source) Trim(Pipe?TEXT("SM_Port5Collar"):TEXT("SM_Port5Lining"));
            Trim(Pipe?TEXT("SM_FieldSeal"):TEXT("SM_FieldGuide"));
            auto* Arrow=Trim(Pipe?(Output?TEXT("SM_Port5PipeOut"):TEXT("SM_Port5PipeIn")):
                (Output?TEXT("SM_Port5BeltOut"):TEXT("SM_Port5BeltIn")));
            if (Arrow)
                if (auto* Mat=Arrow->CreateDynamicMaterialInstance(0))
                {
                    Mat->SetVectorParameterValue(TEXT("Signal"),Output?FLinearColor::Black:FLinearColor(2.7f,.83f,.12f));
                    if (Output){ Outputs.Add(Socket); Signals.Add(Mat); }
                }
        }
    }
    if (Render && Source)
    {
        // An Industry model can support more lanes than its native actor.
        // Cover only the spare openings on this instance, with no new socket.
        for (int32 J=0;J<4;++J)
            for (int32 I=Native[J].Num();I<Authored[J].Num();++I)
            {
                auto* Cap=Mount(Actor,Frame,Shape(J>=2?TEXT("SM_FI_BlankPipe"):TEXT("SM_FI_BlankBelt")),
                    Authored[J][I]->GetRelativeLocation());
                if (!Cap) continue;
                Cap->SetRelativeRotation(Authored[J][I]->GetRelativeRotation());
            }
        for (auto* Object : Templates)
        {
            auto* Template=Cast<UIndustryMachineMotion>(Object);
            if (!Template)
            {
                if (Object->GetFName()==TEXT("LoadDial") || Object->GetFName()==TEXT("AuxiliaryEquipment"))
                {
                    auto* Detail=CastChecked<UStaticMeshComponent>(Object);
                    if (auto* Instance=Mount(Actor,Frame,Detail->GetStaticMesh(),Detail->GetRelativeLocation()))
                    {
                        Instance->SetRelativeTransform(Detail->GetRelativeTransform());
                    }
                }
                continue;
            }
            if (Preview)
            {
                // No product stock, molten effects or alternate tooling in a
                // placement ghost. Use the authored idle pose of its hardware.
                if (Template->Selected && Template->IsVisible())
                    if (auto* Hardware=Mount(Actor,Frame,Template->GetStaticMesh(),Template->GetRelativeLocation()))
                        Hardware->SetRelativeTransform(Template->GetRelativeTransform());
                continue;
            }
            auto* Part=NewObject<UIndustryMachineMotion>(Actor,Template->GetFName(),RF_Transient);
            Part->SetStaticMesh(Template->GetStaticMesh());
            Part->SetupAttachment(Frame);
            Part->Origin=Template->Origin;
            Part->Kind=Template->Kind;
            Part->Track=Template->Track;
            Part->Selected=Template->Selected;
            Part->PrimaryComponentTick.bStartWithTickEnabled=Building && Part->Kind==2;
            Part->Pose(0,0,0,0);
            Part->RegisterComponent();
            if (Template->GetFName()==TEXT("Drive_Toolbench_4"))
            {
                auto* Die=NewObject<UStaticMeshComponent>(Actor,TEXT("HeadingPlaten"),RF_Transient);
                Die->SetMobility(EComponentMobility::Movable);
                Die->SetCollisionEnabled(ECollisionEnabled::NoCollision);
                Die->SetCanEverAffectNavigation(false);
                Die->SetupAttachment(Part);
                Die->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(TEXT("SM_FieldPunch"))));
                Die->SetVisibility(false);
                Die->RegisterComponent();
            }
        }
    }
    if (Render && Moving && Drive)
    {
        Pivot=Drive->Pivot;
        Axis=Drive->Axis;
        RPM=Drive->RPM;
        Stroke=Drive->Stroke;
        Rotor=Mount(Actor,Frame,Moving,Pivot);
        Pillar=Drive->Pillar;
        Lens=Mount(Actor,Frame,LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(TEXT("SM_FieldLens"))),Pillar);
    }
    if (Preview && Render) FPlacementAccess::Refresh(Preview);
    Actor->Tags.AddUnique(TEXT("FactoryIndustry.Fitted"));
    if (Building && Render)
    {
        InstallIndustryPaint(Building,EIndustryFrame::Powered,Key);
        if (!Rotor) SetComponentTickInterval(.25f);
    }
    else PrimaryComponentTick.bStartWithTickEnabled=false;
    RegisterComponent();
}

void UIndustryPresentation::TickComponent(float Delta,ELevelTick Tick,FActorComponentTickFunction* Function)
{
    Super::TickComponent(Delta,Tick,Function);
    auto* Building=Cast<AFGBuildable>(GetOwner());
    if (!Building) return;
    auto* Factory=Cast<AFGBuildableFactory>(Building);
    const bool Working=Factory && Factory->IsProducing() && !Factory->IsProductionPaused();
    const bool Seen=Building->WasRecentlyRendered(1.f);
    auto* PC=GetWorld()->GetFirstPlayerController();
    const auto* Eye=PC?PC->GetViewTarget():nullptr;
    const double Dist=Eye?FVector::DistSquared(Eye->GetActorLocation(),Building->GetActorLocation()):0.;
    const bool Active=Seen && Dist<400000000. && (!Factory || Factory->GetIsSignificant());
    const float Delay=!Active?.5f:!Rotor?.25f:!Working&&Speed<.001?.2f:Dist>64000000.?.1f:Dist>16000000.?.05f:0.f;
    if (!FMath::IsNearlyEqual(GetComponentTickInterval(),Delay)) SetComponentTickInterval(Delay);
    if (!Active) return;
    if (Rotor)
    {
        const double Target=Working?FMath::Sqrt(FMath::Max(.01,double(Factory->GetCurrentPotential()))):0.;
        Speed+=(Target-Speed)*(1.-FMath::Exp(-Delta*2.5));
        Angle=FMath::Fmod(Angle+Speed*RPM*UE_DOUBLE_TWO_PI*Delta/60.,UE_DOUBLE_TWO_PI);
        if (Stroke>0) Rotor->SetRelativeLocation(Pivot+Axis*(Stroke*FMath::Sin(Angle)));
        else Rotor->SetRelativeRotation(FQuat(Axis,Angle));
        Rise+=((Working?2.:Factory&&Factory->HasPower()?1.:0.)-Rise)*(1.-FMath::Exp(-Delta*10));
        if (Lens) Lens->SetRelativeLocation(Pillar+FVector(0,0,34*Rise));
    }
    Poll-=Delta;
    if (Poll>0) return;
    Poll=.25;
    const auto& Color=Building->GetCustomizationData_Native();
    if (Color.Data!=Swatch)
    {
        Swatch=Color.Data;
        ApplyIndustryPaint(Building,Color,EIndustryFrame::Powered,Key);
    }
    const auto* Machine=Cast<AFGBuildableManufacturer>(Building);
    const auto Job=Machine?Machine->GetCurrentRecipe():TSubclassOf<UFGRecipe>();
    for (int32 I=0;I<Outputs.Num();++I)
    {
        auto* Port=Outputs[I].Get();
        if (!IsValid(Port) || !Signals[I]) continue;
        bool On=Working;
        if (Machine)
        {
            auto* Pipe=Cast<UFGPipeConnectionComponent>(Port);
            const int32 Slot=Pipe?Pipe->GetInventoryAccessIndex():CastChecked<UFGFactoryConnectionComponent>(Port)->GetInventoryAccessIndex();
            On=Job && Job.GetDefaultObject()->GetProducts().IsValidIndex(Slot);
            if (On)
            {
                const auto Item=Job.GetDefaultObject()->GetProducts()[Slot].ItemClass;
                On=Item && ((Pipe!=nullptr)==(UFGItemDescriptor::GetForm(Item)!=EResourceForm::RF_SOLID));
            }
        }
        Signals[I]->SetVectorParameterValue(TEXT("Signal"),On?FLinearColor(.47f,3.2f,1.08f):FLinearColor::Black);
    }
}
