#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "IndustryProviderTypes.generated.h"

class UFGRecipe;
class UFGSchematic;
class AFGBuildable;

UENUM(BlueprintType)
enum class EIndustryProfileMode : uint8 { Replace, Extend };

UENUM(BlueprintType)
enum class EIndustryDisposition : uint8 { KeepNative, Suppress, Replace };

USTRUCT(BlueprintType)
struct FACTORYINDUSTRY_API FIndustryPort
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly) FName Name;
    UPROPERTY(BlueprintReadOnly) FTransform Local;
    UPROPERTY(BlueprintReadOnly) bool Pipe = false;
    UPROPERTY(BlueprintReadOnly) bool Output = false;
};

USTRUCT(BlueprintType)
struct FACTORYINDUSTRY_API FIndustryEquipment
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly) FName Id;
    UPROPERTY(BlueprintReadOnly) TSoftClassPtr<AFGBuildable> Actor;
    UPROPERTY(BlueprintReadOnly) TArray<FIndustryPort> Ports;
    UPROPERTY(BlueprintReadOnly) FName NativeDescriptor;
    UPROPERTY(BlueprintReadOnly) FName NativePlacement;
    UPROPERTY(BlueprintReadOnly) TSoftClassPtr<AFGBuildable> NativeActor;
};

USTRUCT(BlueprintType)
struct FACTORYINDUSTRY_API FIndustryMachineSettings
{
    GENERATED_BODY()
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FName EquipmentId;
    // Zero speed and negative power mean inherit. Zero MW is an explicit value.
    UPROPERTY(EditAnywhere, BlueprintReadWrite) float Speed = 0;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) float PowerMW = -1;
};

USTRUCT(BlueprintType)
struct FACTORYINDUSTRY_API FIndustryPlacement
{
    GENERATED_BODY()
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FName NativeDescriptor;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) EIndustryDisposition Disposition = EIndustryDisposition::KeepNative;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FName EquipmentId;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) TSoftClassPtr<UFGRecipe> BuildRecipe;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) TSoftClassPtr<UFGSchematic> Gate;
};

USTRUCT(BlueprintType)
struct FACTORYINDUSTRY_API FIndustryJob
{
    GENERATED_BODY()
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Id;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FName Set;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) TSoftClassPtr<UFGRecipe> Recipe;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) TSoftClassPtr<UFGSchematic> Gate;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) TArray<FName> Equipment;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FName MotionPreset;
};

UCLASS(BlueprintType)
class FACTORYINDUSTRY_API UIndustryProfileAsset : public UPrimaryDataAsset
{
    GENERATED_BODY()
public:
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) FName Plugin;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) FName ProviderId;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) FName ProfileId;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) int32 Schema = 1;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) int32 ApiMajor = 1;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) int32 MinApiMinor = 0;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) int32 ContentRevision = 1;
    // Opt in to Content/Industry/Profiles/<ProfileId>.json from the same plugin.
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) bool ReadSettingsPatch = false;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) bool RequestActivation = false;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) FName Campaign;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) EIndustryProfileMode Mode = EIndustryProfileMode::Replace;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) FName BaseProfileId;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) int32 BaseRevision = 1;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) TArray<FName> AllowedExtensions;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) TArray<FName> EnabledSets;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) TArray<FIndustryPlacement> Placements;
    // Newly accessible equipment with no occupied vanilla role. NativeDescriptor
    // must be None. Requires an explicit placement recipe and progression gate.
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) TArray<FIndustryPlacement> AdditionalBuildings;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) TArray<FIndustryMachineSettings> Settings;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) TArray<FIndustryJob> Jobs;
};

USTRUCT(BlueprintType)
struct FACTORYINDUSTRY_API FIndustryProfileState
{
    GENERATED_BODY()
    UPROPERTY(BlueprintReadOnly, SaveGame) FName Id;
    UPROPERTY(BlueprintReadOnly, SaveGame) int32 Revision = 0;
    UPROPERTY(BlueprintReadOnly, SaveGame) FString Fingerprint;
    UPROPERTY(BlueprintReadOnly, SaveGame) bool Vanilla = false;
};
