# Factory Industry integration

## Runtime dependencies

SML `^3.12.1`, FactoryParts `^0.4.1`. See [the dependency manifest](dependencies.json). Engine plugins in the descriptor are supplied by the game environment.

Use [IndustryProducerCompatibility.h](Public/IndustryProducerCompatibility.h) when another mod replaces a manufacturer. Create an FIndustryProducerRule with Retired and Substitute classes. Set InputSlots and OutputSlots to the replacement’s actual solid inventory and port limits. Put recipes that must keep their existing route in OptOut.

Keep a reference to UIndustryProducerCompatibility. On authority bind OnRecipeRouteMissing, call Start with the mod content registry, your provider name, rules and a failure text, and handle a false return. Call Stop before unloading. Test a single-input recipe and a recipe exceeding your slot count. Log the rejected route instead of silently removing the original producer.

[Browse the public C++ reference headers](Public). These are interface snapshots. The Steam ZIP is a runtime build. For native compilation use matching editor modules and generated headers in your Satisfactory development project. Do not put the reference headers into the game Mods folder.

## Consumer plugin

Add this entry to your .uplugin Plugins array. For C++ add `FactoryIndustry` to PrivateDependencyModuleNames in Build.cs, or use PublicDependencyModuleNames when exposing its types from your public headers. Declare FactoryParts directly too if you call its API.

```json
{
  "Name": "FactoryIndustry",
  "Enabled": true,
  "SemVersion": "^0.4.1"
}
```
