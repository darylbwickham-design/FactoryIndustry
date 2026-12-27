using UnrealBuildTool;

public class FactoryIndustry : ModuleRules
{
    public FactoryIndustry(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "FactoryGame", "SML", "FactoryParts" });
        PrivateDependencyModuleNames.AddRange(new[] { "AssetRegistry", "Projects", "Json", "Slate", "SlateCore", "InputCore" });
    }
}
