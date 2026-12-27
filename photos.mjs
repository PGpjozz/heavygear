// Photo list and download. Runs at build time. If a photo cannot be fetched, the page links to Wikimedia's copy instead.
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
const rows=[
["home","d/d8/Caterpillar_330_excavator_on_a_pile_of_dirt.jpg","Matthew T Rader","CC BY-SA 4.0"],
["excavator","0/03/Caterpillar_330_Excavator.jpg","Matthew T Rader","CC BY-SA 4.0"],
["forklift","8/8f/Forklift.jpeg","Mdornseif","CC BY-SA 4.0"],
["reach-truck","5/54/TargetWarehouseFKL.jpg","Excel23","CC BY-SA 4.0",1],
["telehandler","4/4d/Telehandler_Suspended_Load_Training.jpg","Vallyplant","CC BY 4.0"],
["mobile-crane","4/4d/20100225-Liebherr_LTM_1200-5.jpg","© 2010 K. Krallis, SV1XV","CC BY-SA 3.0"],
["tlb","f/f6/JCB_3CX_Backhoe_loader.jpg","S. Lampkin, U.S. Air Force","Public domain"],
["front-end-loader","1/18/Caterpillar_950k_Wheel_Loader.jpg","Matthew T Rader","CC BY-SA 4.0"],
["dump-truck","7/79/Caterpillar_haul_truck%2C_Luminant_Energy_Kosse_lignite_mine_%285556779421%29.jpg","Roy Luck","CC BY 2.0"],
["bulldozer","7/70/Bulldozer_vehicle_working.jpg","U.S. Fish and Wildlife Service","Public domain"],
["grader","8/8c/2018-08-25_%28103%29_Caterpillar_grader_in_Frankenfels%2C_Austria.jpg","GT1976","CC BY-SA 4.0"],
["roller","6/61/Dynapac_CA152_RV70_01.jpg","Calle Eklund/V-wolf","CC BY 3.0"],
["skid-steer","f/f5/Bobcat_S650_skid_steer_loader_%2815084521732%29.jpg","Bob Adams from George, South Africa","CC BY-SA 2.0"]];
const label=id=>id==='home'?'Home page':id==='tlb'?'TLB':id==='skid-steer'?'Skid steer loader':id[0].toUpperCase()+id.slice(1).replaceAll('-',' ');
const lic=l=>l.startsWith('CC')?`https://creativecommons.org/licenses/${l.slice(3).toLowerCase().replace(' ','/')}`:'';
const base='https://upload.wikimedia.org/wikipedia/commons/';
const photos=Object.fromEntries(rows.map(([id,path,artist,l,full])=>{const file=path.slice(5);return[id,{for:label(id),title:decodeURIComponent(file).replaceAll('_',' ').replace(/\.\w+$/,''),artist,lic:l,licurl:lic(l),page:'https://commons.wikimedia.org/wiki/File:'+file,img:full?base+path:`https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/1280px-${file}`}]}));
writeFileSync('photos.json',JSON.stringify(photos));
mkdirSync('photos',{recursive:true});
const wait=s=>new Promise(r=>setTimeout(r,s*1000));
if(!process.env.SKIP)for(const [id,p] of Object.entries(photos))for(let i=0;i<3&&!existsSync(`photos/${id}.jpg`);i++){
 const r=await fetch(p.img,{headers:{'User-Agent':'site-build/1.0'}}).catch(()=>null);
 if(r?.ok)writeFileSync(`photos/${id}.jpg`,Buffer.from(await r.arrayBuffer()));
 else{const s=+(r?.headers.get('retry-after')||3);console.log(id,r?.status,s);if(s>30)break;await wait(s)}
 await wait(1);
}
