#pragma once
#include "IndustryMachinery.h"
#include "IndustryBenchTools.generated.h"

namespace IndustryBench
{
    using FTools=TArray<TObjectPtr<UStaticMeshComponent>>;
    void Build(AActor* Owner,USceneComponent* Frame,const TCHAR* Key,FTools& Tools,
        TObjectPtr<UStaticMeshComponent>* Pack=nullptr);
    void Advance(const FTools& Tools,const FIndustryToolStroke& Motion,bool Live,double Progress);
}


UCLASS()
class UIndustryBenchDrive final : public UActorComponent
{
    GENERATED_BODY()
public:
    UIndustryBenchDrive();
    UPROPERTY(Transient) TObjectPtr<UMaterialInstanceDynamic> Output;
    bool bReady=false,bInitialized=false,bMoving=true;
    UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Tools;
    virtual void TickComponent(float Delta,ELevelTick Type,FActorComponentTickFunction* TickFn) override;
};
