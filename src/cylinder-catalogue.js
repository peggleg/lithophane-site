import additions from './cylinder-additions.json' with {type:'json'};

const collections=[
 ['christmas','Christmas','Christmas Mountains','Christmas Village'],
 ['easter','Easter','Daffodil Stream','Blossom Bridge'],
 ['halloween','Halloween','Moonlit Manor','Pumpkin Woodland'],
 ['valentine','Valentine’s Day','The Rose Garden','Swans at Dusk'],
 ['newyear','New Year','Midnight by the Lake','The Hilltop Observatory'],
 ['mother','Mother’s Day','The Cottage Garden','Blossom Meadow'],
 ['father','Father’s Day','The Lakeside Canoe','The Mountain Railway'],
 ['thanksgiving','Thanksgiving','Harvest Farm','The Autumn Watermill'],
];
export const cylinderCollections=[...collections.map(([id,name])=>({id,name})),{id:'newyear-2027',name:'New Year 2027'},{id:'gonk',name:'Gonk'},{id:'animals',name:'Animals'},{id:'cartoons',name:'Cartoons'},{id:'gaming',name:'Gaming'},{id:'kids-tv',name:'Kids TV Shows'},{id:'christmas-movies',name:'Christmas Movies'},{id:'movies',name:'Movies'},{id:'sport',name:'Sport'},{id:'snoopy',name:'Snoopy'},{id:"fantasy",name:"Fantasy Worlds"},{id:"vehicles",name:"Vehicles"},{id:"space",name:"Space Exploration"},{id:"underwater",name:"Underwater Life"},{id:"superheroes",name:"Superheroes"},{id:"tv-comedy",name:"TV Comedy"},{id:"highland-cows",name:"Highland Cows"},{id:"capybaras",name:"Capybaras"},{id:"winged-garden",name:"Butterflies, Dragonflies & Friends"},{id:"gingerbread",name:"Gingerbread"}];
export const cylinderCatalogue=[
 ...collections.flatMap(([collection,season,...names])=>names.map((name,row)=>({id:collection+'-'+(row+1),collection,season,name,row,rows:2,orientation:'landscape',asset:collection+'.webp',dateAdded:'2026-11-03'}))),
 ...additions,
];
