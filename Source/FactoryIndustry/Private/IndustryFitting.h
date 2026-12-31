#pragma once
#include "CoreMinimal.h"
#include "FGPowerConnectionComponent.h"
#include "Buildables/FGBuildable.h"
#include "FGBackgroundThread.h"
#include "InstanceData.h"
#include "Components/MeshComponent.h"
#include "Engine/SimpleConstructionScript.h"

namespace IndustryNative
{

    // The SDK copies the connection's relative transform onto the marker.
    // Both need the same parent, including on a rotated or nested hologram.
    inline USceneComponent* GuideParent(USceneComponent* Socket,USceneComponent* Root)
    {
        return Socket->GetAttachParent() ? Socket->GetAttachParent() : Root;
    }

    // Do not let the effect rebuild stock proxy meshes from the class's
    // instance list. Use an empty list on this fitted actor only. Native
    // code can still query the object and the original template is intact.
    inline void IsolateInstances(UObject* Owner,TObjectPtr<UAbstractInstanceDataObject>& Data)
    {
        if (Data && Data->HasValidInstanceData())
            Data=NewObject<UAbstractInstanceDataObject>(Owner,NAME_None,RF_Transient);
    }

    struct FConstructionAccess : AFGBuildable
    {
        static void RetireInstances(AFGBuildable* Building)
        {
            Building->Internal_CallRemoveInstances();
            IsolateInstances(Building,Building->*(&FConstructionAccess::mInstanceDataCDO));
        }
    };

    inline void RetireMesh(UMeshComponent* Mesh,bool Preview)
    {
        // HiddenInGame and visibility are independent. The native build
        // effect toggles hidden state again when it reveals the building.
        Mesh->SetRenderCustomDepth(false);
        Mesh->SetHiddenInGame(true,false);
        Mesh->SetVisibility(false,false);
        Mesh->ComponentTags.Remove(FName(*MAIN_MESH_NAME));
        if (!Preview) Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    }

    inline const FName MaskTag(TEXT("FactoryIndustry.StockFogRetired"));
    struct FMaskPlan
    {
        int32 Fog=0,Other=0;
        bool OnlyFog() const { return Fog>0 && Other==0; }
    };

    // Pool handles do not expose their proxy type. Only retire the complete
    // group when the template consists exclusively of conveyor fog proxies.
    // Sign snaps, ladders and ordinary meshes are not poolable components.
    inline FMaskPlan InspectMasks(const AFGBuildable* Building)
    {
        FMaskPlan Plan;
        auto* Actual=Cast<UBlueprintGeneratedClass>(Building->GetDecorationTemplate().Get());
        for (auto* Class=Actual; Class; Class=Cast<UBlueprintGeneratedClass>(Class->GetSuperClass()))
        {
            if (!Class->SimpleConstructionScript) continue;
            for (auto* Node : Class->SimpleConstructionScript->GetAllNodes())
            {
                auto* Proxy=Cast<UFGPoolableProxyComponentBase>(Node->GetActualComponentTemplate(Actual));
                if (!Proxy) continue;
                if (Proxy->GetClass()->GetFName()==TEXT("BPC_PoolableFogPlane_C")) ++Plan.Fog;
                else ++Plan.Other;
            }
        }
        return Plan;
    }

    inline UFGBuildableSparseDataObject* WithoutFog(UObject* Outer,UFGBuildableSparseDataObject* Original)
    {
        auto* Copy=NewObject<UFGBuildableSparseDataObject>(Outer,Original->GetClass(),NAME_None,RF_Transient,Original);
        Copy->mFogPlaneLocations.Reset();
        return Copy;
    }

    // Eight utility cabinets share the 164 cm high termination box authored
    // in foundry.cjs. FrackingExtractor is powered by its pressurizer.
    inline bool PowerAnchor(FName Key,const TArray<UObject*>& Templates,FVector& Local)
    {
        for (auto* Object : Templates)
            if (const auto* Plug=Cast<UFGPowerConnectionComponent>(Object))
                if (Plug->GetFName()==TEXT("PowerConnection") && !Plug->IsHidden())
                {
                    Local=Plug->GetRelativeLocation();
                    return true;
                }
        struct FCabinet { const TCHAR* Name; FVector Base; };
        static const FCabinet Cabinets[]={
            {TEXT("Native.WaterPump"),{-357,-81,400}},
            {TEXT("Native.OilPump"),{11,-442,88}},
            {TEXT("Native.FrackingSmasher"),{0,-538,230}},
            {TEXT("Native.GeneratorCoal"),{315,-972,58}},
            {TEXT("Native.GeneratorFuel"),{-537,-284,65}},
            {TEXT("Native.GeneratorGeoThermal"),{-149,-530,400}},
            {TEXT("Native.GeneratorNuclear"),{-407,-1688,119}},
            {TEXT("Native.AlienPowerBuilding"),{0,-869,276}}
        };
        for (const auto& Cabinet : Cabinets)
            if (Key==Cabinet.Name)
            {
                Local=Cabinet.Base+FVector(0,0,164);
                return true;
            }
        return false;
    }

    inline void PlaceTerminal(UFGPowerConnectionComponent* Socket,const FTransform& Frame,const FVector& Local)
    {
        const FVector World=Frame.TransformPosition(Local);
        const auto Mobility=Socket->Mobility;
        if (Mobility==EComponentMobility::Static) Socket->SetMobility(EComponentMobility::Movable);
        Socket->SetWorldLocation(World);
        if (Mobility==EComponentMobility::Static) Socket->SetMobility(Mobility);
        Socket->ComponentTags.AddUnique(TEXT("IndustryPowerTerminal"));
    }

    // Fittings are model geometry. Never parent them to a native socket
    // whose relative transform may be restored by construction/replication.
    inline FTransform TrimPose(const FTransform& SocketLocal,bool Pipe,bool HasSource)
    {
        const FVector Offset=Pipe ? FVector(-14,0,0) :
            (HasSource ? FVector(38,0,0) : FVector(-63.5,0,-72.384));
        const FQuat Rotation=SocketLocal.GetRotation();
        return FTransform(Rotation,SocketLocal.GetLocation()+Rotation.RotateVector(Offset));
    }
}
