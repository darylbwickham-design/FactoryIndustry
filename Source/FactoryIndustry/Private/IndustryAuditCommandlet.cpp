#include "IndustryAuditCommandlet.h"
#include "IndustryProviderRegistry.h"
#include "IndustryRecipeDefinitions.h"
#include "IndustryEquipment.h"
#include "IndustryNativeRoles.h"
#include "IndustryWorkshop.h"
#include "Engine/World.h"
#include "Engine/StaticMesh.h"
#if WITH_EDITOR
#include "StaticMeshResources.h"
#include "IndustryDistance.h"
#include "IndustryFitting.h"
#include "Engine/Texture2D.h"
#include "Materials/MaterialInstanceConstant.h"
#include "Serialization/MemoryWriter.h"
#endif
#include "Engine/BlueprintGeneratedClass.h"
#include "Engine/SCS_Node.h"
#include "Engine/SimpleConstructionScript.h"
#include "FGFactoryConnectionComponent.h"
#include "FGPipeConnectionComponent.h"
#include "FGClearanceData.h"
#include "FGLadderComponent.h"
#include "FGAttachmentPointComponent.h"
#include "FGAttachmentPoint.h"
#include "PhysicsEngine/BodySetup.h"
#include "UObject/UnrealType.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

UIndustryAuditCommandlet::UIndustryAuditCommandlet()
{
    IsClient=false;
    IsServer=false;
    IsEditor=true;
    LogToConsole=true;
}

int32 UIndustryAuditCommandlet::Main(const FString& Params)
{
#if WITH_EDITOR
    // No map load, simulation, content registration, unlock or asset save.
    auto* World=NewObject<UWorld>(GetTransientPackage());
    auto Make=[&](){return NewObject<UIndustryProviderRegistry>(World);};
    auto* Registry=Make();
    FString Error;
    TArray<FString> Results;
    int32 Failures=0;
    auto Test=[&](bool Pass,const FString& Label)
    {
        if (!Pass) ++Failures;
        Results.Add(FString(Pass?TEXT("PASS "):TEXT("FAIL "))+Label);
    };
    Test(Registry->Prepare(Error) && Registry->GetEffectiveProfile().Vanilla &&
        Registry->GetPlacements().Num()==20 && Registry->GetJobs().IsEmpty(),TEXT("fresh native profile with no extra jobs"));
    Test(GetIndustryRecipeDefinitions().Num()==0,TEXT("no global production recipe catalogue"));
    Test(!IndustryNative::ByDescriptor(TEXT("Desc_GeneratorBiomass_Automated_C")),TEXT("automated biomass retains its stock presentation and unlock"));
    Test(!IndustryNative::ByDescriptor(TEXT("Desc_GeneratorBiomass_C")),TEXT("HUB burners are excluded"));
    FIndustryProfileState BadSave=Registry->GetEffectiveProfile();
    BadSave.Fingerprint+=TEXT("conflict");
    Registry->bArmed=true;
    Test(!Registry->Activate(BadSave,Error) && !Registry->UsesVanilla(),TEXT("reject profile drift before commit"));
    Test(!Registry->Activate({},Error) && !Registry->UsesVanilla(),TEXT("unmarked world cannot activate policy"));
    Registry->bArmed=false;
    int32 Ports=0;
    int32 MovingParts=0;
    int32 ServicePorts=0;
    TArray<FString> Shapes;
    TArray<FString> Fittings,Walkways;
    auto* WalkwayType=LoadClass<UFGAttachmentPointType>(nullptr,
        TEXT("/Game/FactoryGame/Buildable/-Shared/AttachmentPointTypes/APT_Walkway.APT_Walkway_C"));
    int32 Extensions=0,ExtraSnaps=0,ExtraLadders=0;
    // Private offline mechanical inspection. Only the user's modular meshes
    // are written. Never copy game geometry or alter the source packages.
    const bool bInspect=FParse::Param(*Params,TEXT("InspectGeometry"));
    const FString Folder=FPaths::ProjectSavedDir()/TEXT("IndustryInspection");
    if (bInspect && !IFileManager::Get().MakeDirectory(*Folder,true)) return 2;
    TSet<FName> Written;
    TArray<FString> Assembly;
    auto Inspect=[&](const FString& Machine,const FString& Part,UStaticMesh* Mesh,const FTransform& T)
    {
        if (!bInspect || !Mesh) return;
        const FString Package=Mesh->GetOutermost()->GetName();
        if (!Package.StartsWith(TEXT("/FactoryIndustry/Works/")) &&
            !Package.StartsWith(TEXT("/FactoryParts/Works/"))) return;
        const auto P=T.GetLocation(),S=T.GetScale3D();
        const auto Q=T.GetRotation();
        Assembly.Add(FString::Printf(TEXT("%s|%s|%s|%g|%g|%g|%g|%g|%g|%g|%g|%g|%g"),
            *Machine,*Part,*Mesh->GetName(),P.X,P.Y,P.Z,Q.X,Q.Y,Q.Z,Q.W,S.X,S.Y,S.Z));
        if (Written.Contains(Mesh->GetFName())) return;
        auto* Data=Mesh->GetRenderData();
        if (!Data || !Data->LODResources.Num()) { Test(false,Mesh->GetName()); return; }
        const auto& LOD=Data->LODResources[0];
        const auto& VB=LOD.VertexBuffers;
        const auto Indices=LOD.IndexBuffer.GetArrayView();
        int32 Vertices=VB.PositionVertexBuffer.GetNumVertices(),Count=Indices.Num();
        if (!Count || !Vertices || !VB.StaticMeshVertexBuffer.GetNumTexCoords())
        { Test(false,TEXT("empty mesh ")+Mesh->GetName()); return; }
        TArray<uint8> Buffer;
        Buffer.Reserve(8+32*Vertices+4*Count);
        FMemoryWriter Writer(Buffer);
        Writer << Vertices << Count;
        for (int32 V=0; V<Vertices; ++V)
        {
            auto Pos=VB.PositionVertexBuffer.VertexPosition(V);
            auto Normal=VB.StaticMeshVertexBuffer.VertexTangentZ(V);
            auto UV=VB.StaticMeshVertexBuffer.GetVertexUV(V,0);
            Writer << Pos.X << Pos.Y << Pos.Z << Normal.X << Normal.Y << Normal.Z << UV.X << UV.Y;
        }
        for (int32 I=0; I<Count; ++I) { uint32 Index=Indices[I]; Writer << Index; }
        if (Buffer.Num()!=8+32*Vertices+4*Count ||
            !FFileHelper::SaveArrayToFile(Buffer,*(Folder/(Mesh->GetName()+TEXT(".bin")))))
        { Test(false,TEXT("geometry write ")+Mesh->GetName()); return; }
        Written.Add(Mesh->GetFName());
    };
    const bool InspectDistance=FParse::Param(*Params,TEXT("InspectDistance"));
    TArray<FString> DistanceReport;
    int32 VerifiedModels=0;
    if (InspectDistance)
    {
        auto* Panel=LoadObject<UStaticMesh>(nullptr,TEXT("/FactoryIndustry/Works/SM_FI_DistanceCard.SM_FI_DistanceCard"));
        Test(Panel && Panel->GetNumLODs()==1 && Panel->GetNumTriangles(0)==2 &&
            Panel->GetBoundingBox().GetSize().Equals(FVector(0,100,100),.02),TEXT("distance card geometry"));
        bool Orientations=true;
        for (int32 V=0;V<128;++V)
        {
            const auto Direction=IndustryDistance::Rotation(V).Vector();
            const int32 Chosen=IndustryDistance::Capture(Direction);
            Orientations&=Direction.Equals(IndustryDistance::Rotation(Chosen).Vector(),.001);
        }
        using Band=IndustryDistance::EBand;
        Test(Orientations && IndustryDistance::Select(.024,Band::Detail)==Band::Card &&
            IndustryDistance::Select(.030,Band::Card)==Band::Card &&
            IndustryDistance::Select(.030,Band::Reduced)==Band::Reduced &&
            IndustryDistance::Select(.080,Band::Reduced)==Band::Reduced &&
            IndustryDistance::Select(.080,Band::Detail)==Band::Detail &&
            IndustryDistance::Select(.091,Band::Card)==Band::Detail,TEXT("distance directions and hysteresis"));
    }
    const auto List=Registry->ListEquipment();
    Test(List.Num()==92,TEXT("83 reusable classes and 9 native service roles"));
    for (const auto& Item : List)
    {
        FString Key=Item.Id.ToString();
        Key.RemoveFromStart(TEXT("FactoryIndustry.Equipment."));
        if (Key.StartsWith(TEXT("Native.")))
        {
            ServicePorts+=Item.Ports.Num();
            continue;
        }
        Ports+=Item.Ports.Num();
        for (const auto& Port : Item.Ports)
        {
            const auto Location=Port.Local.GetLocation();
            Fittings.Add(FString::Printf(TEXT("%s|%s|%d|%d|%.3f|%.3f|%.3f|%.3f"),*Key,*Port.Name.ToString(),
                Port.Pipe,Port.Output,Location.X,Location.Y,Location.Z,Port.Local.Rotator().Yaw));
        }
        auto* Type=Item.Actor.Get();
        TArray<UObject*> Components;
        if (Type) Type->GetDefaultObject()->GetDefaultSubobjects(Components);
        if (Type && Key==TEXT("Boiler"))
        {
            auto* Boiler=Type->GetDefaultObject();
            const auto* Usable=FindFProperty<FBoolProperty>(AFGBuildable::StaticClass(),TEXT("mIsUseable"));
            const auto* UI=FindFProperty<FSoftClassProperty>(AFGBuildable::StaticClass(),TEXT("mInteractWidgetSoftClass"));
            const auto* Widget=UI?UI->ContainerPtrToValuePtr<FSoftObjectPtr>(Boiler):nullptr;
            Test(Usable && Usable->GetPropertyValue_InContainer(Boiler),TEXT("Boiler interaction enabled on class default"));
            Test(Widget && Widget->ToSoftObjectPath().GetAssetName()==TEXT("Widget_Manufacturing_C") &&
                 Widget->LoadSynchronous(),TEXT("Boiler native manufacturer widget resolves"));
        }
        bool Body=false;
        int64 FullCount=0,ReducedCount=0;
        bool DetailValid=true;
        const auto* Model=InspectDistance?IndustryDistance::Find(FName(*Key)):nullptr;
        int32 Drivers=0;
        for (auto* Obj : Components)
        {
            if (auto* Mesh=Cast<UStaticMeshComponent>(Obj))
            {
                if (Mesh->GetFName()==TEXT("HighwaterBody")) Body=Mesh->GetStaticMesh()!=nullptr;
                if (auto* Motion=Cast<UIndustryMachineMotion>(Mesh))
                {
                    ++MovingParts;
                    if (Motion->Kind==2) ++Drivers;
                    if (!Motion->GetStaticMesh()) Test(false, Motion->GetName()+TEXT(" missing mesh"));
                }
                if (UStaticMesh* Shape=Mesh->GetStaticMesh())
                {
                    Inspect(Key,Mesh->GetName(),Shape,Mesh->GetRelativeTransform());
                    if (Model && Shape->GetOutermost()->GetName().StartsWith(TEXT("/FactoryIndustry/Works/")))
                    {
                        const int32 N=Shape->GetNumLODs();
                        const int32 Full=N?Shape->GetNumTriangles(0):0;
                        const int32 Low=N?Shape->GetNumTriangles(N-1):0;
                        FullCount+=Full;
                        ReducedCount+=Low;
                        const bool Frame=Mesh->GetFName()==TEXT("HighwaterBody") || Mesh->GetFName()==TEXT("AccessExtension");
                        const bool Valid=Low>0 && Low<=Full && (N>1 || Full<192) && (!Frame || N>=4);
                        DetailValid&=Valid;
                        if (!Valid) UE_LOG(LogTemp,Warning,TEXT("Industry LOD mismatch %s %d %d %d"),*Shape->GetName(),N,Full,Low);
                        FString Counts;
                        for (int32 I=0;I<N;++I) Counts+=FString::Printf(TEXT("|%d"),Shape->GetNumTriangles(I));
                        DistanceReport.Add(Key+TEXT("|")+Shape->GetName()+Counts);
                    }
                    const auto Local=Shape->GetBoundingBox();
                    Shapes.Add(FString::Printf(TEXT("%s|%s|%s|%.4f|%.4f|%.4f|%.4f|%.4f|%.4f|%d"),
                        *Key,*Mesh->GetName(),*Shape->GetName(),Local.Min.X,Local.Min.Y,Local.Min.Z,
                        Local.Max.X,Local.Max.Y,Local.Max.Z,Shape->GetNumLODs()));
                }
            }
        }
        int32 Docks=0,Ladders=0;
        bool Extension=false,Original=false;
        TArray<FTransform> Unique;
        for (auto* Obj : Components)
        {
            if (auto* Mesh=Cast<UStaticMeshComponent>(Obj); Mesh && Mesh->GetFName()==TEXT("AccessExtension"))
            {
                Extension=true;
                ++Extensions;
                UStaticMesh* Shape=Mesh->GetStaticMesh();
                Test(Shape && Shape->GetName()==TEXT("SM_FI_Walk_")+Key &&
                    Shape->GetBodySetup() && Shape->GetBodySetup()->CollisionTraceFlag==CTF_UseComplexAsSimple &&
                    Mesh->GetCollisionResponseToChannel(ECC_Pawn)==ECR_Block &&
                    Mesh->GetCollisionEnabled()!=ECollisionEnabled::NoCollision &&
                    Mesh->GetRelativeTransform().Equals(FTransform::Identity),Key+TEXT(" load bearing catwalk"));
            }
            if (auto* P=Cast<UFGAttachmentPointComponent>(Obj))
            {
                ++Docks;
                auto* Owner=CastChecked<AActor>(Type->GetDefaultObject());
                // The editor SDK stub returns an empty FFGAttachmentPoint.
                // Check the actual component template used by both build paths.
                const auto* PointType=FindFProperty<FClassProperty>(P->GetClass(),TEXT("mType"));
                const auto Transform=P->GetRelativeTransform();
                const auto Pos=Transform.GetLocation();
                const auto Rot=Transform.Rotator();
                const bool Base=P->GetFName()==TEXT("Walkway");
                Original|=Base;
                if (!Base) ++ExtraSnaps;
                Test(WalkwayType && PointType && PointType->GetObjectPropertyValue_InContainer(P)==WalkwayType &&
                    P->GetOuter()==Owner && P->GetAttachParent() && P->GetAttachParent()->GetFName()==TEXT("HighwaterBody") &&
                    P->GetAttachmentPointUsage()==EAttachmentPointUsage::EAPU_BuildableOnly &&
                    !Unique.ContainsByPredicate([&](const auto& T){return T.Equals(Transform);}) &&
                    FMath::IsNearlyZero(Rot.Pitch) && FMath::IsNearlyZero(Rot.Roll) &&
                    (Base ? (FMath::IsNearlyEqual(Pos.Z,400.) && FMath::IsNearlyEqual(Rot.Yaw,-90.)) :
                      (Pos.Z>=200. && Pos.Z<=400. && FMath::IsNearlyZero(FMath::Sin(FMath::DegreesToRadians(Rot.Yaw*2.))))),
                    Key+TEXT(" walkway type, owner, unique pose and usage ")+P->GetName());
                Unique.Add(Transform);
                Walkways.Add(FString::Printf(TEXT("%s|%s|%.3f|%.3f|%.3f|%.3f"),*Key,*P->GetName(),Pos.X,Pos.Y,Pos.Z,Rot.Yaw));
            }
            if (auto* L=Cast<UFGLadderComponent>(Obj))
            {
                ++Ladders;
                if (L->GetName().StartsWith(TEXT("HWLadder10")) && L->GetName().Len()>=11)
                {
                    ++ExtraLadders;
                    const auto Pos=L->GetRelativeLocation();
                    Walkways.Add(FString::Printf(TEXT("%s|%s|%.3f|%.3f|%.3f|%.3f"),*Key,*L->GetName(),Pos.X,Pos.Y,Pos.Z,L->GetRelativeRotation().Yaw));
                }
                Test(L->GetUnscaledBoxExtent().Z>0 && L->GetCollisionResponseToChannel(ECC_Pawn)==ECR_Overlap,
                    Key+TEXT(" ladder query ")+L->GetName());
            }
        }
        Test((Docks>0)==(Ladders>0) && Original==(Docks>0) && Extension==(Docks>1),Key+TEXT(" deck paired with climb access"));
        if (Model)
        {
            ++VerifiedModels;
            const FString Name=TEXT("MI_FI_Distance_")+Key;
            auto* Finish=LoadObject<UMaterialInstanceConstant>(nullptr,*(TEXT("/FactoryIndustry/Works/")+Name+TEXT(".")+Name));
            UTexture* Texture=nullptr;
            if (Finish) Finish->GetTextureParameterValue(FMaterialParameterInfo(TEXT("Atlas")),Texture);
            auto* Sheet=Cast<UTexture2D>(Texture);
            Test(Body && Drivers==1 && DetailValid && FullCount>ReducedCount && Model->Span>0 &&
                Sheet && Sheet->GetName()==TEXT("T_FI_Distance_")+Key && !Sheet->SRGB &&
                Sheet->Source.GetSizeX()==1024 && Sheet->Source.GetSizeY()==1024 &&
                Sheet->CompressionSettings==TC_BC7 && Finish->GetBlendMode()==BLEND_Masked,
                TEXT("distance mesh and impostor ")+Key);
        }
        Test(Body && (Drivers==1 || Key.StartsWith(TEXT("Field"))),
            FString::Printf(TEXT("%s ports=%d status drivers=%d"),*Key,Item.Ports.Num(),Drivers));
    }
    if (InspectDistance)
    {
        Test(VerifiedModels==80,TEXT("80 distance assemblies"));
        if (!FFileHelper::SaveStringArrayToFile(DistanceReport,*(FPaths::ProjectSavedDir()/TEXT("IndustryDistance.txt")))) return 2;
    }
    Test(ServicePorts==10,TEXT("10 native service connections in provider inventory"));
    Test(Ports==369,FString::Printf(TEXT("factory CDO connection count %d"),Ports));
    Test(MovingParts==1129,FString::Printf(TEXT("machine motion components %d"),MovingParts));
    FFileHelper::SaveStringArrayToFile(Fittings,*(FPaths::ProjectSavedDir()/TEXT("IndustryFittings.txt")));
    Test(Extensions==73 && ExtraSnaps==198 && ExtraLadders==53,
        FString::Printf(TEXT("catwalks %d additional snaps %d additional ladders %d"),Extensions,ExtraSnaps,ExtraLadders));
    FFileHelper::SaveStringArrayToFile(Walkways,*(FPaths::ProjectSavedDir()/TEXT("IndustryWalkways.txt")));
    TArray<FString> NativePorts,NativeVolumes;
    int32 TransportGuides=0,PowerGuides=0;
    for (const auto& Role : IndustryNative::Roles)
    {
        auto* Type=LoadClass<AFGBuildable>(nullptr,Role.Path);
        Test(Type!=nullptr,FString(TEXT("stock class "))+Role.Descriptor);
        if (Type)
        {
            if (auto* Data=FindFProperty<FArrayProperty>(Type,TEXT("mClearanceData")))
            {
                const auto* Entry=CastField<FStructProperty>(Data->Inner);
                if (Entry && Entry->Struct==FFGClearanceData::StaticStruct())
                    for (const auto& V : *Data->ContainerPtrToValuePtr<TArray<FFGClearanceData>>(Type->GetDefaultObject()))
                    {
                        const FBox B=V.GetTransformedClearanceBox();
                        NativeVolumes.Add(FString::Printf(TEXT("%s|%.3f|%.3f|%.3f|%.3f|%.3f|%.3f"),Role.Key,
                            B.Min.X,B.Min.Y,B.Min.Z,B.Max.X,B.Max.Y,B.Max.Z));
                    }
            }
        }
        UStaticMesh* Housing=nullptr;
        bool PreviewParts=true;
        FString Key=Role.Key;
        if (Key.RemoveFromStart(TEXT("Native.")))
        {
            for (auto* Suffix : {TEXT(""),TEXT("_Drive")})
            {
                const FString Name=TEXT("SM_FI_")+Key+Suffix;
                auto* Mesh=LoadObject<UStaticMesh>(nullptr,*(TEXT("/FactoryIndustry/Works/")+Name+TEXT(".")+Name));
                Test(Mesh && Mesh->GetMaterial(0) && Mesh->GetNumLODs()>0 &&
                     Mesh->GetBoundingBox().IsValid,TEXT("loaded ")+Name);
                if (!*Suffix) Housing=Mesh;
                else PreviewParts=Mesh!=nullptr;
                if (!Mesh) continue;
                Inspect(TEXT("Native.")+Key,Name,Mesh,FTransform::Identity);
                auto Box=Mesh->GetBoundingBox();
                Shapes.Add(FString::Printf(TEXT("Native.%s|%s|%s|%.4f|%.4f|%.4f|%.4f|%.4f|%.4f|%d"),
                    *Key,*Name,*Name,Box.Min.X,Box.Min.Y,Box.Min.Z,Box.Max.X,Box.Max.Y,Box.Max.Z,Mesh->GetNumLODs()));
            }
        }

        // Verify the native templates loaded from this SDK, rather than
        // inferring terminal counts from the Industry recipe catalogue.
        int32 PowerCount=0;
        bool SinglePin=true;
        TArray<UObject*> Parts;
        if (auto* Plant=FindIndustryEquipment(Role.Key))
            Plant->GetDefaultObject()->GetDefaultSubobjects(Parts);
        FVector LocalPower=FVector::ZeroVector;
        const bool HasPower=IndustryNative::PowerAnchor(Role.Key,Parts,LocalPower);
        auto* Stock=Type?Type->GetDefaultObject<AFGBuildable>():nullptr;
        if (Stock)
        {
            const auto Masks=IndustryNative::InspectMasks(Stock);
            const bool Belts=Role.Lanes[0]+Role.Lanes[1]>0;
            bool Independent=true;
            if (auto* Sparse=Stock->GetBuildableSparseData(); Sparse && !Sparse->mFogPlaneLocations.IsEmpty())
            {
                const int32 Count=Sparse->mFogPlaneLocations.Num();
                auto* Copy=IndustryNative::WithoutFog(GetTransientPackage(),Sparse);
                Independent=Copy!=Sparse && Copy->mFogPlaneLocations.IsEmpty() &&
                    Sparse->mFogPlaneLocations.Num()==Count && Copy->FogPlaneMesh==Sparse->FogPlaneMesh;
            }
            Test(Independent && Masks.OnlyFog()==Belts && !Masks.Other,
                FString::Printf(TEXT("%s isolated masks %d other pooled %d"),Role.Key,Masks.Fog,Masks.Other));
        }

        auto* Actual=Cast<UBlueprintGeneratedClass>(Type);
        for (auto* C=Actual; C; C=Cast<UBlueprintGeneratedClass>(C->GetSuperClass()))
        {
            if (!C->SimpleConstructionScript) continue;
            for (auto* Node : C->SimpleConstructionScript->GetAllNodes())
            {
                auto* Template=Cast<USceneComponent>(Node->GetActualComponentTemplate(Actual));
                auto* Pipe=Cast<UFGPipeConnectionComponent>(Template);
                auto* Belt=Cast<UFGFactoryConnectionComponent>(Template);
                if (auto* Power=Cast<UFGPowerConnectionComponent>(Template); Power && !Power->IsHidden())
                {
                    ++PowerCount;
                    SinglePin&=Power->GetWireConnectionLocations().IsEmpty();
                }
                if (!Pipe && !Belt) continue;
                NativePorts.Add(FString::Printf(TEXT("%s|%s|%s|%d|%s|%s|%s"),Role.Descriptor,
                    *Node->GetVariableName().ToString(),Pipe?TEXT("Pipe"):TEXT("Belt"),
                    Pipe?int32(Pipe->GetPipeConnectionType()):int32(Belt->GetDirection()),
                    *Node->ParentComponentOrVariableName.ToString(),*Template->GetRelativeLocation().ToString(),
                    *Template->GetRelativeRotation().ToString()));
            }
        }

        const bool Unpowered=FName(Role.Key)==TEXT("Native.FrackingExtractor");
        Test(SinglePin && PowerCount==(Unpowered?0:1) && HasPower==!Unpowered,
            FString::Printf(TEXT("%s exposed power sockets %d"),Role.Key,PowerCount));

        // Test the terminal against actual render triangles at LOD0. A wire
        // endpoint should be just inside the insulator or on the cabinet top.
        for (auto* Object : Parts)
        {
            auto* Part=Cast<UStaticMeshComponent>(Object);
            if (!Part) continue;
            if (Object->GetFName()==TEXT("HighwaterBody")) Housing=Part->GetStaticMesh();
            if (auto* Motion=Cast<UIndustryMachineMotion>(Part); Motion && Motion->Selected && Motion->IsVisible())
                PreviewParts&=Motion->GetStaticMesh()!=nullptr && Motion->GetRelativeTransform().IsValid();
        }
        Test(Housing && Housing->GetNumLODs() && PreviewParts,FString(Role.Key)+TEXT(" placement shell and idle hardware"));
        if (HasPower && Housing && Housing->GetRenderData() && Housing->GetNumLODs())
        {
            const auto& LOD=Housing->GetRenderData()->LODResources[0];
            const auto& VB=LOD.VertexBuffers.PositionVertexBuffer;
            const auto Indices=LOD.IndexBuffer.GetArrayView();
            double Clearance=DBL_MAX;
            for (int32 Triangle=0;Triangle+2<Indices.Num();Triangle+=3)
            {
                const FVector A(VB.VertexPosition(Indices[Triangle]));
                if (FMath::Abs(A.X-LocalPower.X)>150 || FMath::Abs(A.Y-LocalPower.Y)>150 ||
                    FMath::Abs(A.Z-LocalPower.Z)>100) continue;
                const FVector B(VB.VertexPosition(Indices[Triangle+1])),C(VB.VertexPosition(Indices[Triangle+2]));
                if (FVector::CrossProduct(B-A,C-A).IsNearlyZero()) continue;
                const FVector Near=FMath::ClosestPointOnTriangleToPoint(LocalPower,A,B,C);
                Clearance=FMath::Min(Clearance,FVector::Dist(Near,LocalPower));
            }
            Test(Clearance<6.,FString::Printf(TEXT("%s power %s nearest housing %.2f cm"),Role.Key,*LocalPower.ToString(),Clearance));
        }

        // Simulate the native reveal on a transient component. Check that
        // its old body cannot reappear and the source instance list survives.
        auto* OldMesh=NewObject<UStaticMeshComponent>(GetTransientPackage());
        OldMesh->SetStaticMesh(Housing);
        OldMesh->ComponentTags.Add(FName(*MAIN_MESH_NAME));
        OldMesh->SetRenderCustomDepth(true);
        IndustryNative::RetireMesh(OldMesh,false);
        OldMesh->SetHiddenInGame(false,false);
        auto* Original=Stock?Stock->GetLightweightInstanceData():nullptr;
        const int32 InstanceCount=Original?Original->GetInstanceData().Num():0;
        TObjectPtr<UAbstractInstanceDataObject> LocalData=Original;
        IndustryNative::IsolateInstances(OldMesh,LocalData);
        const bool Isolated=InstanceCount ?
            (LocalData && LocalData!=Original && LocalData->GetOuter()==OldMesh && !LocalData->HasValidInstanceData()) :
            LocalData==Original;
        Test(Stock && Housing && Isolated && Original==Stock->GetLightweightInstanceData() &&
            (!Original || Original->GetInstanceData().Num()==InstanceCount) && !OldMesh->IsVisible() &&
            !OldMesh->bRenderCustomDepth && !OldMesh->ComponentHasTag(FName(*MAIN_MESH_NAME)) &&
            OldMesh->GetCollisionEnabled()==ECollisionEnabled::NoCollision,
            FString(Role.Key)+TEXT(" isolated construction geometry"));

        FIndustryEquipment Item;
        Test(Registry->FindEquipment(Role.Key,Item) && Item.NativeDescriptor==Role.Descriptor,
            FString(TEXT("mapping "))+Role.Key);
        // Exercise the same socket-local transform used to attach the trim
        // to the frame. Include off-grid yaw, negative coordinates and the
        // elevated utility models. Do not change a template or spawn a world.
        bool Aligned=true,GuidesAligned=true;
        int32 Counts[4]={};
        TArray<FTransform> GuidePoses;
        // DescribePorts and Bind sort by name. Spare openings are capped.
        for (const auto& Port : Item.Ports)
        {
            const int32 J=(Port.Pipe?2:0)+(Port.Output?1:0);
            if (Counts[J]>=Role.Lanes[J]) continue;
            ++Counts[J];
            GuidePoses.Add(Port.Local);
        }
        for (int32 J=0;J<4;++J) GuidesAligned&=Counts[J]==Role.Lanes[J];
        TransportGuides+=GuidePoses.Num();
        if (FName(Role.Key)==TEXT("Rollstand"))
            GuidesAligned&=GuidePoses.Num()==2 &&
                GuidePoses[0].GetLocation().Equals(FVector(-700,-400,100),.01) &&
                GuidePoses[1].GetLocation().Equals(FVector(700,-200,100),.01);
        if (HasPower)
        {
            ++PowerGuides;
            GuidePoses.Add(FTransform(LocalPower));
        }
        for (double Yaw : {0.,45.,90.,180.,270.})
        {
            const FTransform Root(FRotator(0,Yaw,0),FVector(-15200,11900,2140));
            // The stripped SDK does not draw guides. Reproduce its relative
            // placement on real scene components and check the world result.
            auto* Base=NewObject<USceneComponent>(GetTransientPackage());
            Base->SetWorldTransform(Root);
            for (const auto& Pose : GuidePoses)
            {
                auto* Socket=NewObject<USceneComponent>(GetTransientPackage());
                Socket->SetupAttachment(Base);
                Socket->SetRelativeTransform(Pose);
                auto* Marker=NewObject<UStaticMeshComponent>(GetTransientPackage());
                Marker->SetupAttachment(IndustryNative::GuideParent(Socket,Base));
                const FTransform Arrow(FRotator(0,180,0),FVector(37,0,15));
                Marker->SetRelativeTransform(Arrow*Socket->GetRelativeTransform());
                GuidesAligned&=Marker->GetAttachParent()==Base &&
                    Marker->GetComponentTransform().Equals(Arrow*Pose*Root,.001) &&
                    Socket->GetComponentTransform().Equals(Pose*Root,.001);
            }
            if (HasPower)
            {
                auto* Plug=NewObject<UFGPowerConnectionComponent>(GetTransientPackage());
                IndustryNative::PlaceTerminal(Plug,Root,LocalPower);
                Aligned&=Plug->GetComponentLocation().Equals(Root.GetLocation()+Root.GetRotation().RotateVector(LocalPower),.001)
                    && Plug->ComponentHasTag(TEXT("IndustryPowerTerminal"));
            }
            for (const auto& Port : Item.Ports)
            {
                const bool Authored=!Parts.IsEmpty();
                const auto Detail=IndustryNative::TrimPose(Port.Local,Port.Pipe,Authored)*Root;
                const auto Socket=Port.Local*Root;
                // The pipe collar is authored 14 cm behind its connector.
                // Belt guides have an offset pivot built into the source mesh.
                const FVector Mark=Port.Pipe?FVector(14,0,0):FVector(63.5,0,72.384);
                const FVector Expected=(!Port.Pipe && Authored)?FVector(101.5,0,72.384):FVector::ZeroVector;
                Aligned&=Detail.TransformPosition(Mark).Equals(Socket.TransformPosition(Expected),.01) &&
                    Detail.GetRotation().Equals(Socket.GetRotation(),.0001);
            }
        }
        Test(Aligned,FString(Role.Key)+TEXT(" trim and terminal alignment at five rotations"));
        Test(GuidesAligned,FString(Role.Key)+TEXT(" single transform placement guides at five rotations"));
    }
    Test(TransportGuides==53 && PowerGuides==19,TEXT("53 transport and 19 power guides"));
    for (auto* Name : {TEXT("SM_FI_BlankPipe"),TEXT("SM_FI_BlankBelt")})
    {
        auto* Mesh=LoadObject<UStaticMesh>(nullptr,*FString::Printf(TEXT("/FactoryIndustry/Works/%s.%s"),Name,Name));
        Test(Mesh && Mesh->GetMaterial(0) && Mesh->GetNumLODs()>0,FString(TEXT("blank "))+Name);
        if (Mesh)
        {
            const auto Box=Mesh->GetBoundingBox();
            Shapes.Add(FString::Printf(TEXT("Fitting|%s|%s|%.4f|%.4f|%.4f|%.4f|%.4f|%.4f|%d"),
                Name,Name,Box.Min.X,Box.Min.Y,Box.Min.Z,Box.Max.X,Box.Max.Y,Box.Max.Z,Mesh->GetNumLODs()));
            Inspect(TEXT("Fitting"),Name,Mesh,FTransform::Identity);
        }
    }
    if (bInspect)
    {
        for (auto* Name : {
#include "IndustryServices.inl"
        })
            Test(Written.Contains(FName(*(FString(TEXT("SM_FI_Service_"))+Name))),FString(TEXT("auxiliary "))+Name);
        // The compact drills are reusable bodies with consumer-owned
        // subclasses. Include them without needing a campaign plugin.
        for (auto* Name : {TEXT("FieldDrill"),TEXT("GridDrill")})
        {
            const FString Body=FString(TEXT("SM_"))+Name;
            Inspect(Name,TEXT("HighwaterBody"),LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(Body)),FTransform::Identity);
            Inspect(Name,TEXT("CuttingFlight"),LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(TEXT("SM_FieldAuger"))),
                FTransform(FVector(-102,0,0)));
            Inspect(Name,TEXT("PortableDrive"),LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(TEXT("SM_FieldMotor"))),
                FTransform(FVector(57,-158,120)));
        }
        for (auto* Type : {AIndustrySampleCrusher::StaticClass(),AIndustryCrucible::StaticClass(),AIndustryPress::StaticClass()})
        {
            TArray<UObject*> Parts;
            Type->GetDefaultObject()->GetDefaultSubobjects(Parts);
            int32 Sockets=0;
            int32 Housings=0;
            bool Power=false;
            for (auto* Part : Parts)
            {
                if (auto* Socket=Cast<UFGFactoryConnectionComponent>(Part))
                {
                    const bool Out=Socket->GetDirection()==EFactoryConnectionDirection::FCD_OUTPUT;
                    const auto Expected=FTransform(FRotator(0,Out?0.:180.,0),FVector(Out?100.:-100.,0.,100.));
                    Test(Socket->GetRelativeTransform().Equals(Expected,.001) && Socket->GetConnectorClearance()==15,
                        Type->GetName()+TEXT(" mounted ")+Socket->GetName());
                    ++Sockets;
                }
                if (auto* Socket=Cast<USceneComponent>(Part); Socket && Socket->GetFName()==TEXT("WorkshopPower"))
                    Power=Socket->GetRelativeLocation().Equals(FVector(0,60,120));
                auto* Mesh=Cast<UStaticMeshComponent>(Part);
                if (!Mesh || !Mesh->GetStaticMesh()) continue;
                FTransform Transform=Mesh->GetRelativeTransform();
                for (auto* Parent=Mesh->GetAttachParent(); Parent; Parent=Parent->GetAttachParent())
                    Transform*=Parent->GetRelativeTransform();
                Inspect(Type->GetName().RightChop(8),Mesh->GetName(),Mesh->GetStaticMesh(),Transform);
                if (Mesh->GetFName()==TEXT("TransferCase"))
                {
                    ++Housings;
                    UStaticMesh* Shape=Mesh->GetStaticMesh();
                    const auto Box=Shape->GetBoundingBox();
                    Test(AIndustryWorkshop::MountEnvelope().IsInsideOrOn(Box.Min) && AIndustryWorkshop::MountEnvelope().IsInsideOrOn(Box.Max),
                        Type->GetName()+TEXT(" compact transfer fits seat"));
                    Shapes.Add(FString::Printf(TEXT("%s|TransferCase|%s|%.4f|%.4f|%.4f|%.4f|%.4f|%.4f|%d"),
                        *Type->GetName(),*Shape->GetName(),Box.Min.X,Box.Min.Y,Box.Min.Z,Box.Max.X,Box.Max.Y,Box.Max.Z,Shape->GetNumLODs()));
                }
            }
            Test(Housings==1,Type->GetName()+TEXT(" compact transfer loaded exactly once"));
            Test(Sockets==2 && Power,Type->GetName()+TEXT(" two belts and workshop power"));
        }
        for (auto* Name : {TEXT("SM_FieldGuide"),TEXT("SM_FieldSeal"),TEXT("SM_Port5Collar"),TEXT("SM_Port5Lining"),
            TEXT("SM_Port5PipeIn"),TEXT("SM_Port5PipeOut"),TEXT("SM_Port5BeltIn"),TEXT("SM_Port5BeltOut")})
            Inspect(TEXT("Fitting"),Name,LoadObject<UStaticMesh>(nullptr,*IndustryArtPath(Name)),FTransform::Identity);
        if (!FFileHelper::SaveStringArrayToFile(Assembly,*(Folder/TEXT("Components.txt")))) return 2;
    }
    FFileHelper::SaveStringArrayToFile(Shapes,*(FPaths::ProjectSavedDir()/TEXT("IndustryMeshes.txt")));
    auto Manifest=[](const TCHAR* Plugin, const TCHAR* Profile)
    {
        auto* Package=CreatePackage(*(FString(TEXT("/"))+Plugin+TEXT("/Tests/Manifest")));
        auto* A=NewObject<UIndustryProfileAsset>(Package,NAME_None,RF_Transient);
        A->Plugin=Plugin;
        A->ProviderId=FName(*(FString(Plugin)+TEXT(".Provider")));
        A->ProfileId=Profile;
        for (const auto& Role : IndustryNative::Roles)
        {
            auto& P=A->Placements.AddDefaulted_GetRef();
            P.NativeDescriptor=Role.Descriptor;
            P.Disposition=EIndustryDisposition::Suppress;
        }
        return A;
    };
    auto* Asset=Manifest(TEXT("MillTest"),TEXT("MillTest.Profile.Custom"));
    auto* Consumer=Make();
    auto& Tune=Asset->Settings.AddDefaulted_GetRef();
    Tune.EquipmentId=TEXT("Toolbench");
    Tune.PowerMW=9;
    Tune.Speed=.75f;
    Test(Consumer->Queue(Asset->Plugin,Asset,Asset->Mode,Error) &&
        Consumer->Queue(Asset->Plugin,Asset,Asset->Mode,Error) && Consumer->Requests.Num()==1 &&
        Consumer->Prepare(Error) && !Consumer->GetEffectiveProfile().Vanilla &&
        Consumer->GetEffectiveProfile().Id==Asset->ProfileId && Consumer->GetJobs().IsEmpty() &&
        Consumer->EffectiveSettings.FindRef(IndustryNative::Full(TEXT("Toolbench"))).PowerMW==9,
        TEXT("explicit independent replacement, idempotent registration, tuning and empty defaults"));
    Test(!Consumer->Queue(Asset->Plugin,Asset,Asset->Mode,Error),TEXT("late registration rejected"));
    Asset->Placements.Pop();
    Test(!Consumer->Validate(Asset,Error),TEXT("incomplete mapping rejected"));
    const FIndustryPlacement Duplicate=Asset->Placements[0];
    Asset->Placements.Add(Duplicate);
    Test(!Consumer->Validate(Asset,Error),TEXT("duplicate role rejected"));
    auto* Passive=Manifest(TEXT("NeutralTest"),TEXT("NeutralTest.Profile.Passive"));
    Passive->Campaign=TEXT("NeutralTest.Campaign");
    auto* Other=Make();
    Test(Other->Queue(Passive->Plugin,Passive,Passive->Mode,Error) && Other->Prepare(Error) &&
        Other->GetEffectiveProfile().Vanilla,TEXT("unrelated campaign does not override defaults"));
    auto* Extension=Manifest(TEXT("SensorTest"),TEXT("SensorTest.Profile.Tools"));
    Extension->Placements.Reset();
    Extension->Mode=EIndustryProfileMode::Extend;
    Extension->BaseProfileId=Registry->GetEffectiveProfile().Id;
    Extension->BaseRevision=1;
    auto& Rate=Extension->Settings.AddDefaulted_GetRef();
    Rate.EquipmentId=TEXT("FactoryIndustry.Equipment.Toolbench");
    Rate.Speed=1.125f;
    auto* Additive=Make();
    Test(Additive->Queue(Extension->Plugin,Extension,Extension->Mode,Error) && Additive->Prepare(Error) &&
        Additive->GetEffectiveProfile().Vanilla && Additive->GetPlacements().Num()==20 &&
        Additive->GetEffectiveProfile().Fingerprint!=Registry->GetEffectiveProfile().Fingerprint,
        TEXT("versioned extension preserves default placements and fingerprints tuning"));
    Rate.Speed=-1;
    Test(!Additive->Validate(Extension,Error),TEXT("negative tuning rejected"));
    Rate.Speed=1;
    Extension->EnabledSets.Add(TEXT("SensorTest.Empty"));
    Test(!Additive->Validate(Extension,Error),TEXT("undeclared enabled job set rejected"));
    Extension->EnabledSets.Reset();
    Extension->ApiMajor=2;
    Test(!Additive->Validate(Extension,Error),TEXT("unrecognized API version rejected"));
    Extension->ApiMajor=1;
    Extension->ProviderId=TEXT("SomebodyElse.Tools");
    Test(!Additive->Validate(Extension,Error),TEXT("foreign provider namespace rejected"));
    auto* Main=Manifest(TEXT("FullTest"),TEXT("FullTest.Profile.Custom"));
    Main->AllowedExtensions.Add(Extension->ProfileId);
    Extension->BaseProfileId=Main->ProfileId;
    Extension->ProviderId=TEXT("SensorTest.Provider");
    auto* First=Make();
    auto* Second=Make();
    Test(First->Queue(Main->Plugin,Main,Main->Mode,Error) &&
        First->Queue(Extension->Plugin,Extension,Extension->Mode,Error) && First->Prepare(Error) &&
        Second->Queue(Extension->Plugin,Extension,Extension->Mode,Error) &&
        Second->Queue(Main->Plugin,Main,Main->Mode,Error) && Second->Prepare(Error) &&
        !First->GetEffectiveProfile().Vanilla && !Second->GetEffectiveProfile().Vanilla &&
        Second->GetEffectiveProfile().Fingerprint==First->GetEffectiveProfile().Fingerprint,
        TEXT("replacement with allowed extension resolves identically in reverse order"));
    FFileHelper::SaveStringArrayToFile(NativeVolumes,*(FPaths::ProjectSavedDir()/TEXT("IndustryNativeVolumes.txt")));
    FFileHelper::SaveStringArrayToFile(NativePorts,*(FPaths::ProjectSavedDir()/TEXT("IndustryNativePorts.txt")));
    const auto Output=FPaths::ProjectSavedDir()/TEXT("IndustryAudit.txt");
    if (!FFileHelper::SaveStringArrayToFile(Results,*Output)) return 2;
    UE_LOG(LogTemp,Display,TEXT("Industry audit: %d assertions, %d failures. %s"),Results.Num(),Failures,*Output);
    return Failures?1:0;
#else
    return 2;
#endif
}
