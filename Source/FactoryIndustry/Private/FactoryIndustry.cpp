#include "Modules/ModuleManager.h"
#include "IndustryMachinery.h"
#include "IndustryBinding.h"
#include "IndustryFitting.h"
#include "Hologram/FGBuildableHologram.h"
#include "FGFactoryConnectionComponent.h"
#include "Hologram/FGConveyorBeltHologram.h"
#include "Patching/NativeHookManager.h"

class FFactoryIndustryModule final : public FDefaultModuleImpl
{
 static void AllowRecessedEnds(const AFGConveyorBeltHologram* Preview,TSet<AActor*>& Ignored)
 {
  // The belt enters the housing at its actual snapped endpoint.
  // Keep clearance checks against every unrelated building.
  for(auto* Building:const_cast<AFGConveyorBeltHologram*>(Preview)->GetAnyConnectedBuildables()){
   if(Cast<AIndustryMachine>(Building)||(Building&&Building->ActorHasTag(TEXT("FactoryIndustry.Fitted"))))Ignored.Add(Building);
  }
 }
 static void AimBelt(TCallScope<bool(*)(AFGConveyorBeltHologram*,const FHitResult&)>& Scope,AFGConveyorBeltHologram* Preview,const FHitResult& Hit)
 {
  auto* Plant=Hit.GetActor();
  if(!Plant||(!Cast<AIndustryMachine>(Plant)&&!Plant->ActorHasTag(TEXT("FactoryIndustry.Fitted"))))return;
  TInlineComponentArray<UFGFactoryConnectionComponent*> Ports(Plant);
  UFGFactoryConnectionComponent* Best=nullptr;
  double Score=DBL_MAX;
  const auto Direction=Preview->GetActiveConnectionDirection();
  for(auto* Port:Ports){
   if(Port->IsConnected())continue;
   if(Direction!=EFactoryConnectionDirection::FCD_ANY && Port->GetDirection()!=Direction)continue;
   const FVector Mouth=Port->GetComponentLocation()+Port->GetForwardVector()*200.;
   const FVector Delta=Port->GetComponentTransform().InverseTransformVectorNoScale(Hit.ImpactPoint-Mouth);
   if(FMath::Abs(Delta.X)>130 || FMath::Abs(Delta.Y)>120 || Delta.Z < -100 || Delta.Z>235)continue;
   const double Distance=Delta.SizeSquared();
   if(Distance<Score){Best=Port;Score=Distance;}
  }
  if(!Best)return;
  FHitResult Aim=Hit;
  Aim.Location=Aim.ImpactPoint=Best->GetComponentLocation();
  Aim.Normal=Aim.ImpactNormal=Best->GetForwardVector();
  if(!Scope(Preview,Aim))Scope(Preview,Hit);
 }
    // The decoration pool can register after the presentation has been
    // fitted. Only the audited fog-only actors opt out of that registration.
    static void SkipStockFog(TCallScope<void(*)(AActor*,float)>& Scope,AActor* Actor,float)
    {
        if (Actor && Actor->ActorHasTag(IndustryNative::MaskTag)) Scope.Cancel();
    }
    FDelegateHandle PoolHandle;
    static void BeforeConstruction(TCallScope<void(*)(AFGBuildable*)>&,AFGBuildable* Building)
    {
        // Native BeginPlay collects effect geometry and creates instances.
        // Leave the hook scope open so SML runs the original exactly once.
        UIndustryPresentation::Fit(Building);
    }
    static void AfterPreview(AFGBuildableHologram* Preview)
    {
        UIndustryPresentation::Fit(Preview);
    }
    FDelegateHandle ConstructionHandle;
    FDelegateHandle HologramHandle;
    FDelegateHandle SnapHandle;
    FDelegateHandle ClearanceHandle;
public:
    void StartupModule() override
    {
#if !WITH_EDITOR
        PoolHandle=SUBSCRIBE_METHOD(FFGBackgroundThread::RegisterActor,&FFactoryIndustryModule::SkipStockFog);
        if (const auto* Building=GetDefault<AFGBuildable>())
            ConstructionHandle=SUBSCRIBE_METHOD_VIRTUAL(AFGBuildable::BeginPlay,Building,&FFactoryIndustryModule::BeforeConstruction);
        if (const auto* Placement=GetDefault<AFGBuildableHologram>())
            HologramHandle=SUBSCRIBE_METHOD_VIRTUAL_AFTER(AFGBuildableHologram::BeginPlay,Placement,&FFactoryIndustryModule::AfterPreview);
        if (const auto* Sample = GetDefault<AFGConveyorBeltHologram>())
        {
            SnapHandle = SUBSCRIBE_METHOD_VIRTUAL(AFGConveyorBeltHologram::TrySnapToActor, Sample, &FFactoryIndustryModule::AimBelt);
            ClearanceHandle = SUBSCRIBE_METHOD_VIRTUAL_AFTER(AFGConveyorBeltHologram::GetIgnoredClearanceActors,
                Sample, &FFactoryIndustryModule::AllowRecessedEnds);
        }
#endif
    }

    void ShutdownModule() override
    {
#if !WITH_EDITOR
        if (PoolHandle.IsValid()) UNSUBSCRIBE_METHOD(FFGBackgroundThread::RegisterActor,PoolHandle);
        if (ConstructionHandle.IsValid()) UNSUBSCRIBE_METHOD(AFGBuildable::BeginPlay,ConstructionHandle);
        if (HologramHandle.IsValid()) UNSUBSCRIBE_METHOD(AFGBuildableHologram::BeginPlay,HologramHandle);
        if (SnapHandle.IsValid()) UNSUBSCRIBE_METHOD(AFGConveyorBeltHologram::TrySnapToActor, SnapHandle);
        if (ClearanceHandle.IsValid()) UNSUBSCRIBE_METHOD(AFGConveyorBeltHologram::GetIgnoredClearanceActors, ClearanceHandle);
#endif
    }
};

IMPLEMENT_MODULE(FFactoryIndustryModule, FactoryIndustry)
