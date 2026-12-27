#pragma once

#include "IndustryProviderTypes.h"
#include "Subsystems/WorldSubsystem.h"
#include "IndustryProviderRegistry.generated.h"

class UGameWorldModule;
class UFactoryWorldPlan;
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FIndustryProfileReady, FIndustryProfileState, Profile);

UCLASS()
class FACTORYINDUSTRY_API UIndustryProviderRegistry : public UWorldSubsystem
{
    GENERATED_BODY()
public:
    static constexpr int32 ApiMajor = 1;
    static constexpr int32 ApiMinor = 1;
    UFUNCTION(BlueprintCallable, Category="Industry|Providers")
    bool RegisterProfile(UGameWorldModule* Source, UIndustryProfileAsset* Asset, FString& Error);
    UFUNCTION(BlueprintCallable, Category="Industry|Providers")
    bool RegisterExtension(UGameWorldModule* Source, UIndustryProfileAsset* Asset, FString& Error);
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    bool Validate(const UIndustryProfileAsset* Asset, FString& Error) const;
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    TArray<FIndustryEquipment> ListEquipment() const;
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    bool FindEquipment(FName Id, FIndustryEquipment& Equipment) const;
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    FIndustryProfileState GetEffectiveProfile() const { return State; }
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    bool GetMachineSettings(FName Id, FIndustryMachineSettings& Settings) const;
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    TArray<FString> GetDiagnostics() const { return Errors; }
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    TArray<FIndustryJob> GetJobs() const { return ActiveJobs; }
    UFUNCTION(BlueprintPure, Category="Industry|Providers")
    TArray<FIndustryPlacement> GetPlacements() const { return ActivePlacements; }
    UPROPERTY(BlueprintAssignable, Category="Industry|Providers") FIndustryProfileReady OnProfileReady;

    bool Collect(UFactoryWorldPlan* Coordinator, FName Owner, FString& Error);
    virtual void Deinitialize() override;
    bool UsesVanilla() const { return bApplied && State.Vanilla; }
    FName GetMotionPreset(UClass* Job) const;
private:
    friend class UIndustryAuditCommandlet;
    friend class AIndustryBinding;
    bool Activate(const FIndustryProfileState& Saved, FString& Error);
    bool bArmed = false;
    bool Queue(FName Owner, UIndustryProfileAsset* Asset, EIndustryProfileMode Mode, FString& Error);
    bool Prepare(FString& Error);
    bool Commit(FString& Error);
    void Undo();
    bool Reject(const FString& Message, FString& Error);
    UPROPERTY() TArray<TObjectPtr<UIndustryProfileAsset>> Requests;
    UPROPERTY() TArray<TObjectPtr<UClass>> Loaded;
    UPROPERTY() TArray<FIndustryJob> ActiveJobs;
    UPROPERTY() TArray<FIndustryPlacement> ActivePlacements;
    TMap<FName,FIndustryMachineSettings> EffectiveSettings;
    TMap<UClass*,FName> Motion;
    TMap<UClass*,FName> Gates;
    TArray<FString> Errors;
    FIndustryProfileState State;
    bool bClosed = false;
    bool bApplied = false;
};
