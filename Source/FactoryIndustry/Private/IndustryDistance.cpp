#include "IndustryDistance.h"
#include "IndustryMachinery.h"
#include "Engine/AssetManager.h"
#include "Engine/StaticMesh.h"
#include "Engine/StreamableManager.h"
#include "Engine/World.h"
#include "Engine/GameInstance.h"
#include "GameFramework/PlayerController.h"
#include "Camera/PlayerCameraManager.h"
#include "Materials/MaterialInterface.h"

// Owned by the existing status-pillar driver. No replicated state, extra tick,
// factory-thread access, or changes to collision, ports or actor significance.
struct FIndustryDistanceState
{
    using EBand=IndustryDistance::EBand;
    const IndustryDistance::FModel* Model=nullptr;
    EBand Band=EBand::Detail;
    FSoftObjectPath Finish;
    FSoftObjectPath Plane;
    TSharedPtr<FStreamableHandle> Pending;
    TWeakObjectPtr<UStaticMeshComponent> Card;
    TArray<TWeakObjectPtr<UStaticMeshComponent>> Hidden;
    TArray<TWeakObjectPtr<UStaticMeshComponent>> Reduced;
    int32 View=INDEX_NONE;
    bool Failed=false;

    explicit FIndustryDistanceState(FName Name):Model(IndustryDistance::Find(Name)) {}

    void Restore()
    {
        for (auto Weak:Hidden) if (auto* Part=Weak.Get()) Part->SetHiddenInGame(false,false);
        Hidden.Reset();
        for (auto Weak:Reduced) if (auto* Part=Weak.Get()) Part->SetForcedLodModel(0);
        Reduced.Reset();
        if (Card.IsValid()) Card->SetVisibility(false);
        Band=EBand::Detail;
    }

    void Request()
    {
        if (Pending || Failed || Card.IsValid()) return;
        const FString Id=FString(TEXT("MI_FI_Distance_"))+Model->Name;
        Finish=FSoftObjectPath(TEXT("/FactoryIndustry/Works/")+Id+TEXT(".")+Id);
        Plane=FSoftObjectPath(TEXT("/FactoryIndustry/Works/SM_FI_DistanceCard.SM_FI_DistanceCard"));
        TArray<FSoftObjectPath> Paths{Plane,Finish};
        Pending=UAssetManager::GetStreamableManager().RequestAsyncLoad(Paths);
        Failed=!Pending.IsValid();
    }

    UStaticMeshComponent* Prepare(AFGBuildableFactory* Owner,USceneComponent* Frame)
    {
        if (Card.IsValid()) return Card.Get();
        if (!Pending || !Pending->HasLoadCompleted()) return nullptr;
        auto* Shape=Cast<UStaticMesh>(Plane.ResolveObject());
        auto* Material=Cast<UMaterialInterface>(Finish.ResolveObject());
        if (!Shape || !Material || !Shape->GetRenderData())
        {
            Failed=true;
            Pending.Reset();
            UE_LOG(LogTemp,Warning,TEXT("Industry distance asset missing on %s. Retaining geometric LODs."),Model->Name);
            return nullptr;
        }
        auto* Proxy=NewObject<UStaticMeshComponent>(Owner,NAME_None,RF_Transient);
        Proxy->SetupAttachment(Frame);
        Proxy->SetMobility(EComponentMobility::Movable);
        Proxy->SetGenerateOverlapEvents(false);
        Proxy->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Proxy->SetCanEverAffectNavigation(false);
        Proxy->SetCastShadow(false);
        Proxy->SetStaticMesh(Shape);
        Proxy->SetMaterial(0,Material);
        Proxy->SetVisibility(false);
        Proxy->SetRelativeLocation(Model->Center);
        Proxy->SetRelativeScale3D(FVector(Model->Span/100.));
        Proxy->RegisterComponent();
        Pending.Reset();
        if (!Proxy->IsRegistered())
        {
            Proxy->DestroyComponent();
            Failed=true;
            return nullptr;
        }
        View=INDEX_NONE;
        Card=Proxy;
        return Proxy;
    }

    void Change(UIndustryMachineMotion* Driver, UStaticMeshComponent* Frame, EBand Next)
    {
        if (Next==Band) return;
        Restore();
        Band=Next;
        if (Next==EBand::Detail)
        {
            Pending.Reset();
            if (Card.IsValid()) Card->DestroyComponent();
            Card.Reset();
            return;
        }
        TInlineComponentArray<UStaticMeshComponent*> Parts(Driver->GetOwner());
        for (auto* Part:Parts)
        {
            // The lens is a live status indicator even on the most distant machines.
            if (Part==Driver || Part==Card.Get() || !Part->GetStaticMesh()) continue;
            const FName Name=Part->GetFName();
            if (Part!=Frame && !Part->IsA<UIndustryMachineMotion>() &&
                !Part->ComponentHasTag(TEXT("IndustryDetail")) && Name!=TEXT("AccessExtension") &&
                Name!=TEXT("AuxiliaryEquipment") && Name!=TEXT("LoadDial") && Name!=TEXT("HeadingPlaten")) continue;
            if (Part->bHiddenInGame) continue;
            if (Next==EBand::Card || (Part!=Frame && Part->Bounds.SphereRadius*2.<Model->Span*.024))
            {
                Part->SetHiddenInGame(true,false);
                Hidden.Add(Part);
            }
            else if (!Part->GetForcedLodModel() && Part->GetStaticMesh()->GetNumLODs()>1)
            {
                Part->SetForcedLodModel(Part->GetStaticMesh()->GetNumLODs());
                Reduced.Add(Part);
            }
        }
        if (Next==EBand::Card) Card->SetVisibility(true);
    }
};

bool UIndustryMachineMotion::UpdateDistance(AFGBuildableFactory* Plant,FName Name,APlayerController* PC)
{
    using EBand=IndustryDistance::EBand;
    if (!Distance) Distance=MakeShared<FIndustryDistanceState>(Name);
    auto& State=*Distance;
    const auto* Model=State.Model;
    auto* Frame=Cast<UStaticMeshComponent>(GetAttachParent());
    if (!Model || !Frame) return false;
    auto* Camera=PC?PC->PlayerCameraManager.Get():nullptr;
    auto* Game=GetWorld()->GetGameInstance();
    if (!Camera || !Game || Game->GetNumLocalPlayers()!=1)
    {
        State.Change(this,Frame,EBand::Detail);
        return false;
    }
    const FVector Local=Frame->GetComponentTransform().InverseTransformPosition(Camera->GetCameraLocation())-Model->Center;
    const double HalfAngle=FMath::DegreesToRadians(FMath::Clamp(double(Camera->GetFOVAngle()),5.,130.)*.5);
    const double Width=Model->Span/(2.*FMath::Max(1.,Local.Size())*FMath::Tan(HalfAngle));
    EBand Next=IndustryDistance::Select(Width,State.Band);
    if (Next!=EBand::Detail) State.Request();
    if (Next==EBand::Card)
    {
        if (auto* Sheet=State.Prepare(Plant,Frame))
        {
            const int32 View=IndustryDistance::Capture(Local);
            if (State.View!=View)
            {
                Sheet->SetRelativeRotation(IndustryDistance::Rotation(View));
                Sheet->SetCustomPrimitiveDataFloat(0,float(View));
                State.View=View;
            }
            const auto& Colors=Plant->GetCustomizationData_Native().Data;
            Sheet->SetCustomPrimitiveDataFloat(1,Colors.Num()>=6?1.f:0.f);
            if (Colors.Num()>=6)
                for (int32 I=0;I<6;++I) Sheet->SetCustomPrimitiveDataFloat(I+2,Colors[I]);
        }
        else Next=EBand::Reduced;
    }
    State.Change(this,Frame,Next);
    return Next==EBand::Card;
}

void UIndustryMachineMotion::EndPlay(const EEndPlayReason::Type Reason)
{
    if (Distance)
    {
        Distance->Restore();
        if (Distance->Card.IsValid()) Distance->Card->DestroyComponent();
        Distance.Reset();
    }
    Super::EndPlay(Reason);
}
