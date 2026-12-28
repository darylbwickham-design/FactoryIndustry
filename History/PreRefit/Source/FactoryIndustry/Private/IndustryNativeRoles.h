#pragma once
#include "CoreMinimal.h"

namespace IndustryNative
{
    struct FRole
    {
        const TCHAR *Descriptor, *Key, *Path, *Recipe;
        int32 Lanes[4];
    };
    inline const FRole Roles[] = {
#include "IndustryNativeRoles.inl"
    };
    static_assert(UE_ARRAY_COUNT(Roles)==21);

    inline FName Full(const TCHAR* Key)
    {
        return FName(*(FString(TEXT("FactoryIndustry.Equipment."))+Key));
    }
    inline const FRole* ByDescriptor(FName Descriptor)
    {
        for (const auto& Role : Roles) if (Descriptor==Role.Descriptor) return &Role;
        return nullptr;
    }
}
