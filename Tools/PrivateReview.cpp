// Compile only in a disposable private Industry SDK stage. This translation
// unit is deliberately outside Source and absent from the deliverable DLL.
#include "CoreMinimal.h"
#include "IndustryBinding.h"
#include "IndustryNativeRoles.h"
#include "IndustryProviderRegistry.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "Engine/GameViewportClient.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "GameFramework/PlayerController.h"
#include "Containers/Ticker.h"
#include "FGRecipeManager.h"
#include "FGRecipe.h"
#include "FGBuildableSubsystem.h"
#include "FGFactoryConnectionComponent.h"
#include "FGPipeConnectionComponent.h"
#include "Buildables/FGBuildableManufacturer.h"
#include "UnrealClient.h"
#include "GameFramework/HUD.h"
#include "Misc/FileHelper.h"

namespace IndustryPrivate
{
struct FReview
{
    FString Mode, Folder;
    int32 Role=0,Stage=0;
    double Step=0,Ready=0,Span=0;
    FVector Base,Focus;
    TWeakObjectPtr<AFGBuildable> Native,Industry;
    TWeakObjectPtr<ACameraActor> Camera;
    TArray<float> Times;
    int32 Good=0;
    double LastFrame=0;
    void Print(FString Line) const
    {
        UE_LOG(LogTemp, Display, TEXT("IndustryReview %s"),*Line);
        FFileHelper::SaveStringToFile(Line+TEXT("\n"),*(Folder/TEXT("results.txt")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM,&IFileManager::Get(),FILEWRITE_Append);
    }
    bool End(const TCHAR* Reason)
    {
        Print(FString::Printf(TEXT("END %s fitted=%d inspected=%d"),Reason,Good,Role));
        FPlatformMisc::RequestExit(false);
        return false;
    }
    static FBox VisibleBounds(AFGBuildable* Actor)
    {
        FBox Box(EForceInit::ForceInit);
        TInlineComponentArray<UStaticMeshComponent*> Parts(Actor);
        for(auto* P:Parts)
            if(P->GetStaticMesh() && !P->bHiddenInGame && P->IsVisible()) Box+=P->Bounds.GetBox();
        if(!Box.IsValid || Box.GetSize().GetMax()<200.)Box=Actor->GetComponentsBoundingBox(true);
        return Box;
    }
    AFGBuildable* Create(UWorld* World,UClass* Type,TSubclassOf<UFGRecipe> Recipe,FVector Location,bool Control)
    {
        auto* System=AFGBuildableSubsystem::Get(World);
        const FTransform T(FQuat::Identity,Location);
        auto* Building=System->BeginSpawnBuildable(Type,T);
        if (!Building) return nullptr;
        if(Recipe)Building->SetBuiltWithRecipe(Recipe);
        if(Control)
        {
            // Reserve the display slot on the control so the existing adapter
            // does not attach twice. No native class default or mesh is edited.
            auto* Marker=NewObject<UIndustryPresentation>(Building,NAME_None,RF_Transient);
            Marker->PrimaryComponentTick.bStartWithTickEnabled=false;
            Marker->RegisterComponent();
        }
        Building->FinishSpawning(T);
        return Building;
    }
    void Frame(APlayerController* PC,bool Reverse)
    {
        const FVector Aim=Reverse?FVector(1.7,1.15,.83):FVector(-1.7,-1.15,.83);
        const FVector Eye=Focus+Aim.GetSafeNormal()*Span;
        Camera->SetActorLocationAndRotation(Eye,(Focus-Eye).Rotation());
        PC->SetViewTarget(Camera.Get());
        if(PC->GetHUD())PC->GetHUD()->bShowHUD=false;
    }
    bool Tick(float Delta)
    {
        const double Now=FPlatformTime::Seconds();
        if(!GEngine||!GEngine->GameViewport)return true;
        UWorld* World=GEngine->GameViewport->GetWorld();
        if(!World||!World->HasBegunPlay()||!World->GetMapName().Contains(TEXT("Persistent_Level")))return true;
        auto* PC=World->GetFirstPlayerController();
        if(!PC||!PC->GetPawn()||!AFGBuildableSubsystem::Get(World)||!AFGRecipeManager::Get(World))return true;
        if(!Ready){Ready=Now;Step=Now+6.;Print(TEXT("Private world started ")+World->GetMapName());}
        if(Now<Step)return true;
        auto* Profiles=World->GetSubsystem<UIndustryProviderRegistry>();
        if(Stage==0)
        {
            if(!Profiles)return End(TEXT("registry missing"));
            const auto Profile=Profiles->GetEffectiveProfile();
            Print(FString::Printf(TEXT("profile=%s active=%d slots=%d catalog=%d jobs=%d"),*Profile.Id.ToString(),
                int32(Profiles->UsesVanilla()),Profiles->GetPlacements().Num(),Profiles->ListEquipment().Num(),Profiles->GetJobs().Num()));
            for(const auto& Item:Profiles->GetDiagnostics())Print(Item);
            if(!Profiles->UsesVanilla())return End(TEXT("profile did not activate"));
            Base=PC->GetPawn()->GetActorLocation()+FVector(0,0,9400);
            Camera=World->SpawnActor<ACameraActor>(Base,FRotator::ZeroRotator);
            if(!Camera.IsValid())return End(TEXT("camera missing"));
            Camera->GetCameraComponent()->SetFieldOfView(55.f);
            Camera->GetCameraComponent()->bConstrainAspectRatio=false;
            PC->SetViewTarget(Camera.Get());
            Stage=1;
        }
        if(Stage==6)
        {
            if(LastFrame)Times.Add(float((Now-LastFrame)*1000.));
            LastFrame=Now;
            if(Times.Num()<240)return true;
            Times.Sort();
            Print(FString::Printf(TEXT("240 frames ms median=%.3f p95=%.3f p99=%.3f worst=%.3f including 30fps cap"),
                Times[119],Times[227],Times[237],Times.Last()));
            return End(TEXT("idle frame sample"));
        }
        if(Role>=int32(UE_ARRAY_COUNT(IndustryNative::Roles)))return End(TEXT("complete"));
        const auto& Def=IndustryNative::Roles[Role];
        auto* Manager=AFGRecipeManager::Get(World);
        if(Stage==1)
        {
            UClass* Type=LoadClass<AFGBuildable>(nullptr,Def.Path);
            TSubclassOf<UFGRecipe> Recipe;
            int32 Count=0;
            for(auto R:Manager->GetAllRecipes())if(R)
            {
                if(R->GetFName()==Def.Recipe)Recipe=R;
                if(UFGRecipe::GetProducedIn(R).Contains(Type))++Count;
            }
            const auto Here=Base+FVector((Role%5-2)*16400.,(Role/5-2)*16400.,0.);
            Print(FString::Printf(TEXT("SPAWN %s type=%d build=%s knownJobs=%d"),Def.Key,int32(Type!=nullptr),*GetNameSafe(Recipe.Get()),Count));
            if(!Type){Role++;return true;}
            if(Mode==TEXT("dense"))
            {
                for(int32 i=0;i<100;i++)Create(World,Type,Recipe,Base+FVector((i%10-5)*1600.,(i/10-5)*1600.,0.),false);
                Focus=Base;Span=19500.;Frame(PC,false);Step=Now+8.;Stage=6;return true;
            }
            // Actor centres are offset along the horizontal view axis.
            const FVector Right=FVector(-1.15,1.7,0).GetSafeNormal();
            const double Separation=Role==17?4470.:Role>=11?3420.:Role>=7?3990.:2440.;
            Native=Create(World,Type,Recipe,Here-Right*(Separation*.5),true);
            Industry=Create(World,Type,Recipe,Here+Right*(Separation*.5),false);
            Focus=Here+FVector(0.,0.,670.);
            Span=Separation*2.7;
            Frame(PC,false);
            Stage=2;Step=Now+1.6;return true;
        }
        if(!Native.IsValid()||!Industry.IsValid())
        {
            Print(TEXT("FAIL missing actor"));Role++;Stage=1;return true;
        }
        if(Stage==2)
        {
            const bool Fitted=Industry->ActorHasTag(TEXT("FactoryIndustry.Fitted"));
            const bool Untouched=!Native->ActorHasTag(TEXT("FactoryIndustry.Fitted"));
            TInlineComponentArray<UFGFactoryConnectionComponent*> Belts(Industry.Get());
            TInlineComponentArray<UFGPipeConnectionComponent*> Pipes(Industry.Get());
            const bool Counts=Belts.Num()==Def.Lanes[0]+Def.Lanes[1] && Pipes.Num()==Def.Lanes[2]+Def.Lanes[3];
            TInlineComponentArray<UStaticMeshComponent*> Shapes(Industry.Get());
            int32 Visible=0,Collision=0;
            for(auto* P:Shapes)if(!P->bHiddenInGame&&P->IsVisible()&&P->GetStaticMesh()){
                Visible++;if(P->GetCollisionEnabled()!=ECollisionEnabled::NoCollision)Collision++;
            }
            const FBox A=VisibleBounds(Native.Get()),B=VisibleBounds(Industry.Get());
            const auto Both=A+B;
            Print(FString::Printf(TEXT("%s %s native=%d fitted=%d belts=%d pipes=%d shown=%d colliding=%d stock=[%s] industry=[%s]"),
                Fitted&&Untouched&&Counts&&Visible&&Collision?TEXT("PASS"):TEXT("FAIL"),Def.Key,int32(Untouched),int32(Fitted),Belts.Num(),Pipes.Num(),
                Visible,Collision,*A.GetSize().ToCompactString(),*B.GetSize().ToCompactString()));
            if(Fitted&&Untouched&&Counts&&Visible&&Collision)Good++;
            if(Mode==TEXT("sweep")){Role++;Stage=1;return true;}
            Focus=Both.GetCenter();
            const FVector D=Both.GetSize();
            Span=FMath::Clamp(FMath::Max(D.X*.57+D.Y*.83,D.Z*1.86)*1.23,2300.,14200.);
            Frame(PC,false);Step=Now+1.4;Stage=3;return true;
        }
        if(Stage==3||Stage==5)
        {
            const auto Stem=FString(Def.Key)+(Stage==3?TEXT("-front.png"):TEXT("-rear.png"));
            FScreenshotRequest::RequestScreenshot(Folder/Stem,false,false);
            if(Stage==5){Role++;Stage=1;}else Stage=4;
            Step=Now+.36;return true;
        }
        Frame(PC,true);Step=Now+1.1;Stage=5;return true;
    }
};
struct FBoot
{
    FBoot()
    {
        const auto* Cmd=FCommandLine::Get();
        static FReview Review;
        if(!FParse::Param(Cmd,TEXT("RenderOffscreen"))||!FParse::Param(Cmd,TEXT("NoSound"))||
           !FParse::Param(Cmd,TEXT("NoAudio"))||!FParse::Param(Cmd,TEXT("Offline"))||
           !FParse::Value(Cmd,TEXT("IndustryPrivateReview="),Review.Mode)||
           !FParse::Value(Cmd,TEXT("IndustryEvidence="),Review.Folder))return;
        if (Review.Folder.Contains(TEXT("/"))||Review.Folder.Contains(TEXT("\\"))||Review.Folder.Contains(TEXT("..")))return;
        Review.Folder=FPaths::ConvertRelativePathToFull(FPaths::ProjectDir()/TEXT("../..")/Review.Folder);
        FPaths::NormalizeDirectoryName(Review.Folder);
        FPaths::CollapseRelativeDirectories(Review.Folder);
        if(!Review.Folder.Contains(TEXT("/FactoryIndustry/.qa/Runtime/")))return;
        FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateLambda([](float Dt){return Review.Tick(Dt);}));
    }
};
static FBoot Boot;
}
