#pragma once
#include "CoreMinimal.h"

// Projection size is a fraction of the viewport width, not a fixed world distance.
// Use the same local axes and view ordering as Tools/bake-distance.cpp.
namespace IndustryDistance
{
    struct FModel
    {
        const TCHAR* Name;
        FVector Center;
        double Span;
    };
    inline const FModel* Find(FName Name)
    {
        static const FModel Models[]={
#include "IndustryDistanceModels.inl"
        };
        static_assert(UE_ARRAY_COUNT(Models)==80);
        static const TMap<FName,const FModel*> ById=[]()
        {
            TMap<FName,const FModel*> Result;
            for (const auto& Model:Models) Result.Add(FName(Model.Name),&Model);
            return Result;
        }();
        return ById.FindRef(Name);
    }
    enum class EBand : uint8 { Detail, Reduced, Card };
    inline EBand Select(double Width,EBand Previous)
    {
        if (Width<(Previous==EBand::Card?.032:.026)) return EBand::Card;
        if (Width<(Previous!=EBand::Detail?.088:.074)) return EBand::Reduced;
        return EBand::Detail;
    }
    inline int32 Capture(const FVector& Local)
    {
        const double Units=8./UE_DOUBLE_PI;
        const int32 X=FMath::RoundToInt(FMath::Atan2(Local.Y,Local.X)*Units)&15;
        const int32 Y=FMath::Clamp(FMath::RoundToInt(FMath::Atan2(Local.Z,Local.Size2D())*Units),-4,4);
        if (Y==4) return 112+(X&7);
        if (Y==-4) return 120+(X&7);
        return (Y+3)*16+X;
    }
    inline FRotator Rotation(int32 Index)
    {
        const int32 Row=Index/16;
        return FRotator(Row<7?(Row-3)*22.5:(Index<120?90.:-90.),(Index%16)*22.5,0.);
    }
}
