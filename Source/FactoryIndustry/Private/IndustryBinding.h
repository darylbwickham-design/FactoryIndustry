#pragma once
#include "IndustryProviderTypes.h"
#include "FGSaveInterface.h"
#include "Subsystem/ModSubsystem.h"
#include "Components/ActorComponent.h"
#include "IndustryBinding.generated.h"

class UMaterialInstanceDynamic;
class UStaticMeshComponent;

UCLASS()
class AIndustryBinding : public AModSubsystem, public IFGSaveInterface
{
    GENERATED_BODY()
public:
    AIndustryBinding();
    virtual bool ShouldSave_Implementation() const override { return !Saved.Id.IsNone(); }
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& Out) const override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
protected:
    virtual void Init() override;
    virtual void BeginPlay() override;
private:
    UPROPERTY(SaveGame,ReplicatedUsing=OnRep_Binding) FIndustryProfileState Saved;
    void StartForWorld();
    UFUNCTION() void OnRep_Binding();
    UFUNCTION() void OnRecipeAvailable(TSubclassOf<UFGRecipe> Recipe);
    void ReconcilePlacements();
    bool Suppresses(TSubclassOf<UFGRecipe> Recipe) const;
    UPROPERTY() TArray<FIndustryPlacement> Placements;
    bool bReconcilePending = false;
    void QueueActor(AActor* Actor);
    void Attach(AActor* Actor);
    FDelegateHandle SpawnHandle;
};

UCLASS()
class UIndustryPresentation : public UActorComponent
{
    GENERATED_BODY()
public:
    UIndustryPresentation();
    static void FitPreview(class AFGBuildableHologram* Actor);
    void Bind(AActor* Actor, FName Descriptor);
    virtual void TickComponent(float Delta,ELevelTick Tick,FActorComponentTickFunction* Function) override;
private:
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Rotor;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Lens;
    UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> Signals;
    UPROPERTY() TArray<TObjectPtr<USceneComponent>> Outputs;
    FVector Pivot = FVector::ZeroVector;
    FVector Axis = FVector::UpVector;
    FVector Pillar = FVector::ZeroVector;
    FName Key;
    TArray<float> Swatch;
    double Angle=0,Speed=0,Stroke=0,RPM=0,Rise=0,Poll=0;
};
