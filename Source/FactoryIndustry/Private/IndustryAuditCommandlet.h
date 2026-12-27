#pragma once
#include "Commandlets/Commandlet.h"
#include "IndustryAuditCommandlet.generated.h"

UCLASS()
class UIndustryAuditCommandlet : public UCommandlet
{
    GENERATED_BODY()
public:
    UIndustryAuditCommandlet();
    virtual int32 Main(const FString& Params) override;
};
