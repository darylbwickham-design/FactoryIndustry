# Compile the real transition methods against small game-thread test doubles.
# /Zs evaluates static_assert without producing a binary or loading the game.
[CmdletBinding()]
param([string]$Compiler = 'cl.exe')
$ErrorActionPreference = 'Stop'
$source = Get-Content -LiteralPath "$PSScriptRoot/../Source/FactoryIndustry/Private/IndustryMineMachine.cpp" -Raw
$methods = foreach ($name in 'ReleaseDrill','TryCompactSelection','AttachNode','HasCharge') {
    $match = [regex]::Match($source, "(?ms)^(?:void|bool) AIndustryMineMachine::$name\([^\r\n]*\r?\n\{.*?^\}")
    if (!$match.Success) {throw "Cannot locate $name"}
    'constexpr ' + $match.Value
}
$fixture = @'
using int32 = int;
struct UClass {};
struct Item { UClass* value; constexpr UClass* Get() const{return value;} constexpr operator bool()const{return value;} };
struct Product {Item ItemClass;};
struct UFGRecipe {
 int id; Product product;
 constexpr const Product* GetProducts()const{return &product;}
 template<class T> constexpr T* GetDefaultObject(){return this;}
};
template<class T> struct TSubclassOf {
 T* ptr;
 constexpr TSubclassOf(T* p=nullptr):ptr(p){}
 constexpr T* operator->()const{return ptr;}
 constexpr T* GetDefaultObject()const{return ptr;}
 constexpr operator bool()const{return ptr;}
 constexpr bool operator==(TSubclassOf rhs)const{return ptr==rhs.ptr;}
};
using JobType=TSubclassOf<UFGRecipe>;
struct Balance {
 int value[3]={};
 constexpr int FindRef(JobType j)const{return value[j->id];}
 constexpr void Add(JobType j,int n){value[j->id]=n;}
 constexpr void Remove(JobType j){value[j->id]=0;}
};
struct FPlatformAtomics {
 static constexpr int InterlockedExchange(int* p,int n){int old=*p;*p=n;return old;}
};
enum EIndustryFrame{FieldDrill, GridDrill};
enum Grade{RP_Pure,RP_Inpure};
struct AFGResourceNode {
 bool occupied=false,blocked=false;
 constexpr bool IsOccupied()const{return occupied;}
 constexpr void SetIsOccupied(bool b){occupied=b;}
 constexpr int GetActorLocation()const{return 0;}
 constexpr Grade GetResourcePurity()const{return RP_Pure;}
};
constexpr bool IsValid(AFGResourceNode* n){return n;}
namespace IndustryMine {
 constexpr int Debit(const UFGRecipe*,bool){return 1;}
 constexpr bool HasStockExtractor(AFGResourceNode* n){return n->blocked;}
}
struct Weak {
 AFGResourceNode* ptr=nullptr;
 constexpr AFGResourceNode* Get()const{return ptr;}
 constexpr void Reset(){ptr=nullptr;}
 constexpr void operator=(AFGResourceNode* n){ptr=n;}
};
struct Inventory {bool empty=true;constexpr bool IsEmpty()const{return empty;}};
struct AIndustryMineMachine {
 Inventory* mOutputInventory=nullptr;
 Weak OreNode;
 AFGResourceNode* candidate=nullptr;
 Balance ParkedOre;
 JobType BoreJob,current;
 int ChargeInDrill=0,HeadGrade=0,SeamLocation=0,scans=0;
 double ScanAfter=0,now=10;
 bool HasSeam=false,bSingleItemCycle=false,portable=false;
 constexpr auto MachineFrame()const{return portable?FieldDrill:GridDrill;}
 constexpr void ApplyGrade(){}
 constexpr void ForceNetUpdate(){}
 constexpr bool IsCompact()const{return true;}
 constexpr int ReservedOre()const{return ChargeInDrill;}
 constexpr auto GetCurrentRecipe()const{return current;}
 constexpr auto* GetWorld(){return this;}
 constexpr double GetTimeSeconds()const{return now;}
 constexpr AFGResourceNode* SelectSeam(UClass*,int,bool newSelection){++scans;return newSelection?candidate:nullptr;}
 constexpr void ReleaseDrill(bool);
 constexpr bool AttachNode(AFGResourceNode*,JobType);
 constexpr bool TryCompactSelection(JobType);
 constexpr bool HasCharge()const;
};
'@
$tests = @'
constexpr bool switchOre(bool portable){
 UClass kindA,kindB;
 UFGRecipe iron{1,{{&kindA}}},chalk{2,{{&kindB}}};
 AFGResourceNode first,second;
 Inventory out;
 AIndustryMineMachine d;
 d.portable=portable;d.mOutputInventory=&out;d.candidate=&first;d.current=&iron;
 if(!d.TryCompactSelection(d.current)||first.occupied==portable)return false;
 d.ChargeInDrill=2;
 if(!d.HasCharge())return false;
 d.current=&chalk;out.empty=false;
 if(d.HasCharge()||d.TryCompactSelection(d.current)||d.scans!=1)return false;
 out.empty=true;d.candidate=nullptr;
 if(d.TryCompactSelection(d.current)||d.OreNode.Get()!=&first||d.ChargeInDrill!=2)return false;
 d.candidate=&second;
 if(d.TryCompactSelection(d.current)||d.scans!=2)return false;
 if(!portable){
  d.now+=2;second.blocked=true;
  if(d.TryCompactSelection(d.current)||!first.occupied||d.ChargeInDrill!=2)return false;
  second.blocked=false;
 }
 d.now+=2;
 if(!d.TryCompactSelection(d.current)||d.ChargeInDrill!=0||first.occupied||second.occupied==portable)return false;
 if(d.ParkedOre.FindRef(&iron)!=2||d.HasCharge())return false;
 d.ChargeInDrill=1;d.candidate=&first;d.current=&iron;
 if(!d.TryCompactSelection(d.current)||!d.HasCharge()||d.ChargeInDrill!=2||second.occupied)return false;
 return d.ParkedOre.FindRef(&iron)==0&&d.ParkedOre.FindRef(&chalk)==1;
}
static_assert(switchOre(false),"powered drill");
static_assert(switchOre(true),"portable drill");
'@
$temporary = Join-Path $PSScriptRoot ([IO.Path]::GetRandomFileName()+'.cpp')
try {
    [IO.File]::WriteAllText($temporary, (@($fixture)+$methods+@($tests) -join [Environment]::NewLine))
    & $Compiler /nologo /std:c++17 /Zs /TP $temporary
    if ($LASTEXITCODE) {throw 'Drill transition test failed'}
    'PASS powered and portable drill transition tests (mock world)'
} finally {
    if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
}
