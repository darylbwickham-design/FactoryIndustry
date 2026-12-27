'use strict';
// Dimensions measured in cm. "u" is the inset from the selected machine
// flank. y increases from the operator station towards the power terminal.
// Each tuple gives the two stringers, crown height, beginning and end of
// the high span, then the optional landing offset around a signal mast.
const ladderStations={
 Mixer:480, Still:408, SteamTurbine:417, Washdeck:548, DPCementMill:396,
 DPPrecastBed:405, DPTransportWorkshop:516, DPRailServiceDepot:516, DPFibreGrader:399, DPCalibrationBench:390, DPPrecisionAssembler:468, DPWorkshopBench:392, Melttower:422, Castingwheel:390, DPTarStill:1275, HighMast:1275
};
const spans={
 MineHead:[74,244,460,-502,494],
 Melttower:[36,161,460,-84,75],
 Transmuter:[14,191],
 DPPrecisionAssembler:[68,213,520,-96,86,123],
 DPWorkshopBench:[62,217,520,-96,84],
 DPCalibrationBench:[40,180,520,-96,85],
 DPFibreGrader:[48,187,520,-96,82],
 Castingwheel:[39,155,440,-80,73,130],
 DPTarStill:[28,154,400,0,0,181],
 HighMast:[51,196],
 Fittingtable:[64,221], Alloypot:[28,200], Mixer:[12,172],
 Wetassembly:[22,196], Settler:[48,228], Preheater:[68,235],
 Fractionator:[52,238], Reactor:[34,226], Filler:[24,197],
 OilMill:[32,225], Accelerator:[55,230], Imprinter:[42,231],
 Boiler:[48,232], SteamTurbine:[30,184],
 Still:[18,159,400,0,0,130], Washdeck:[18,158,400,0,0,130],
 Cylindermill:[18,158,400,0,0,130],
 DPBlastFurnace:[111,253,460,-490,-310],
 DPSteelConverter:[57,184,520,-482,-310],
 DPWheelLathe:[130,258,440,-100,100],
 DPMatteSmelter:[112,254,480,-294,-112],
 DPCopperConverter:[133,258,440,-100,96,123],
 DPContinuousCaster:[133,258,440,-100,100,123],
 DPLimeSlaker:[133,258,500,-104,100],
 DPClinkerCooler:[133,258,460,-104,100,123],
 DPCementMill:[113,238,500,-104,100,123],
 DPPrecastBed:[110,232,480,-104,100,123],
 DPSlagGranulator:[115,257,440,-100,91,123],
 DPFibreBushing:[133,258,440,-100,96,123],
 DPPropagationNursery:[110,237,460,-300,313],
 DPPaperMill:[133,258,440,-100,100,123],
 DPPulpDigester:[117,255,480,-100,100],
 DPRubberCalender:[111,253,440,-292,-110,123],
 DPCoilWinder:[111,233,460,-480,-307,123],
 DPEtchingLine:[117,252,440,-100,100,123],
 DPAirCompressor:[125,255,500,-100,100,123],
 DPTransportWorkshop:[104,218,460,-106,100],
 DPRailServiceDepot:[104,218,460,-104,100,123]
};
// Where an extension already wraps to the operator side, enter through
// its inside rail instead of laying another walkway over the return.
const cross={
 DPGlassFurnace:[289,445],
 DPFilterPress:[123,262], DPSolventStill:[123,258], DPFeedHeater:[123,264],
 DPFloatBath:[181,322], DPAnnealingLehr:[181,322],
 DPAirCondenser:[181,324], DPPressureSwingSeparator:[181,324],
 DPFractionatingColumn:[123,275], DPAcidPlant:[113,229], DPCoolingTower:[110,227],
 DPElectrolyticRecoveryCell:[121,245], DPSurfaceCondenser:[123,253], DPProcessReactor:[126,265]
};
function plan(p,rows,ends){
 const id=p.id,spec=spans[id],side=cross[id];
 if(!side&&!spec)return;
 const route=rows[id==='Accelerator'?0:rows.length-1],{s,t,a,b,h,V,U}=route;
 const [x,y,z]=ends[s>0?1:0],X=p.length/2,Y=p.width/2,D=X-Math.abs(x);
 const [l,r,peak=400,rise,fall,mast]=spec||[];
 const first=side?side[0]-Y:mast?mast-Y:y;
 const last=side?side[1]-Y:Math.max(z,first+142);
 return {id,s,X,Y,D,y,z,first,last,l,r,peak,rise,fall,side:!!side,
    entry:side?(t<0?U:a):Y-(V||b),h,arm:a,straight:!!route.straight};
}
module.exports={spans,cross,plan,ladderStations};
