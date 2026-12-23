import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {buildChallenge,polygonPoints} from '../dist/puzzle-geometry.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=name=>JSON.parse(readFileSync(path.join(root,'dist','data',`${name}.json`),'utf8'));
const patterns=read('patterns');
const chapters=read('chapters');
const styles=read('styles');
const levels=read('levels');
const geometry=read('challenge');
const catalog=read('catalog');
const errors=[];
const check=(condition,message)=>{if(!condition)errors.push(message);};
const unique=(records,kind)=>{
  const seen=new Set();
  for(const record of records){
    check(typeof record.id==='string' && record.id.length>0,`${kind}: missing id`);
    check(!seen.has(record.id),`${kind}: duplicate id ${record.id}`);
    seen.add(record.id);
  }
};
const imageExists=(value,owner)=>{
  check(typeof value==='string' && value.startsWith('./assets/'),`${owner}: invalid image path`);
  if(typeof value!=='string'||!value.startsWith('./assets/'))return;
  const full=path.resolve(root,'dist',value);
  check(full.startsWith(path.join(root,'dist','assets')+path.sep) && existsSync(full),`${owner}: missing image ${value}`);
};

unique(patterns,'pattern');
unique(chapters,'chapter');
unique(levels,'level');
unique(catalog.cultures,'culture');
unique(catalog.colors,'color');
for(const culture of catalog.cultures)check(Boolean(culture.label)&&/^https:\/\//.test(culture.sourceUrl||''),`culture ${culture.id}: missing label or source`);
for(const color of catalog.colors)check(Boolean(color.label)&&/^#[0-9a-fA-F]{6}$/.test(color.hex||''),`color ${color.id}: missing label or invalid swatch`);
const meaningLabels=new Map();

for(const chapter of chapters){
  const members=patterns.filter(p=>p.chapter===chapter.id);
  check(members.length>0,`chapter ${chapter.id}: no patterns`);
  check(members.some(p=>p.id===chapter.coverPatternId),`chapter ${chapter.id}: cover must belong to chapter`);
  check(Boolean(chapter.name&&chapter.tag&&chapter.description),`chapter ${chapter.id}: missing display text`);
}

for(const pattern of patterns){
  const id=pattern.id;
  check(chapters.some(c=>c.id===pattern.chapter),`pattern ${id}: unknown chapter ${pattern.chapter}`);
  check(Boolean(styles[pattern.styleKey]),`pattern ${id}: unknown style ${pattern.styleKey}`);
  check(['artifact','original'].includes(pattern.visualType),`pattern ${id}: invalid visualType`);
  check(Boolean(pattern.name&&pattern.shortName&&pattern.observation),`pattern ${id}: missing display text`);
  check(Array.isArray(pattern.colors)&&pattern.colors.length>0,`pattern ${id}: missing colors`);
  if(Array.isArray(pattern.colors)){
    check(new Set(pattern.colors).size===pattern.colors.length,`pattern ${id}: duplicate color`);
    for(const color of pattern.colors)check(catalog.colors.some(c=>c.id===color),`pattern ${id}: unknown color ${color}`);
  }
  if(pattern.meaningTags!==undefined){
    check(Array.isArray(pattern.meaningTags),`pattern ${id}: invalid meaning tags`);
    if(Array.isArray(pattern.meaningTags)){
      unique(pattern.meaningTags,`pattern ${id} meaning`);
      for(const tag of pattern.meaningTags){
        check(Boolean(tag.label&&tag.text&&tag.sourceName)&&/^https:\/\//.test(tag.sourceUrl||''),`pattern ${id} meaning ${tag.id}: missing text or reference`);
        check(!meaningLabels.has(tag.id)||meaningLabels.get(tag.id)===tag.label,`meaning ${tag.id}: conflicting labels`);
        meaningLabels.set(tag.id,tag.label);
      }
    }
  }
  check(Array.isArray(pattern.sourceDimensions)&&pattern.sourceDimensions.length===2&&pattern.sourceDimensions.every(v=>Number.isFinite(v)&&v>0),`pattern ${id}: invalid source image dimensions`);
  check(Array.isArray(pattern.details)&&pattern.details.length>=3,`pattern ${id}: fewer than three image details`);
  if(Array.isArray(pattern.details)){
    unique(pattern.details,`pattern ${id} detail`);
    for(const detail of pattern.details){
      check(Boolean(detail.title&&detail.text),`pattern ${id} detail ${detail.id}: missing content`);
      check(Array.isArray(detail.focus)&&detail.focus.length===2&&detail.focus.every(v=>Number.isFinite(v)&&v>=0&&v<=100),`pattern ${id} detail ${detail.id}: invalid image focus`);
      check(Number.isFinite(detail.zoom)&&detail.zoom>=1.5&&detail.zoom<=3,`pattern ${id} detail ${detail.id}: invalid zoom`);
    }
  }
  imageExists(pattern.thumbnail,`pattern ${id} thumbnail`);
  imageExists(pattern.sourceImage,`pattern ${id} sourceImage`);
  if(pattern.puzzleImage)imageExists(pattern.puzzleImage,`pattern ${id} puzzleImage`);
  const level=levels.find(l=>l.patternId===id);
  check(Boolean(level),`pattern ${id}: missing level`);
  check(level?.id===pattern.challengeId,`pattern ${id}: challengeId and level id differ`);
  if(pattern.visualType==='artifact'){
    check(/^https:\/\//.test(pattern.sourceUrl||''),`pattern ${id}: artifact source URL missing`);
    check(Boolean(pattern.imageCredit&&pattern.imageRightsNote&&pattern.sourceListingName),`pattern ${id}: artifact rights record missing`);
    check(Boolean(pattern.evidenceLevel),`pattern ${id}: evidence level missing`);
  }
}

for(const level of levels){
  check(patterns.some(p=>p.id===level.patternId),`level ${level.id}: unknown pattern`);
  check(level.reward?.unlockPatternId===level.patternId,`level ${level.id}: reward mismatch`);
  check(Boolean(level.reward?.fragmentId),`level ${level.id}: missing fragment reward`);
  check(Boolean(geometry.layouts?.[level.layoutId]),`level ${level.id}: unknown geometry layout`);
  check(Array.isArray(level.imageDimensions)&&level.imageDimensions.length===2&&level.imageDimensions.every(v=>Number.isFinite(v)&&v>0),`level ${level.id}: invalid image dimensions`);
  check(Boolean(level.observationPrompt),`level ${level.id}: missing observation prompt`);
}

for(const [key,style] of Object.entries(styles)){
  check(catalog.cultures.some(c=>c.id===style.cultureGroup),`style ${key}: unknown culture group`);
  check(Boolean(style.title&&style.intro&&style.sourceName),`style ${key}: missing content`);
  check(/^https:\/\//.test(style.sourceUrl||''),`style ${key}: source URL missing`);
  check(['craft','object'].includes(style.sourceCategory),`style ${key}: source category missing`);
  check(Array.isArray(style.notes)&&style.notes.length>=3,`style ${key}: fewer than three notes`);
}

check(Array.isArray(geometry.viewBox)&&geometry.viewBox.length===4,`challenge geometry: invalid viewBox`);
check(geometry.imageBounds?.width>0&&geometry.imageBounds?.height>0,`challenge geometry: invalid image bounds`);
check(Array.isArray(geometry.imageCenter)&&geometry.imageCenter.length===2,`challenge geometry: invalid image center`);
for(const [id,layout] of Object.entries(geometry.layouts||{})){
  check(Number.isInteger(layout.rows)&&Number.isInteger(layout.columns)&&layout.rows>0&&layout.columns>0&&layout.rows*layout.columns<=geometry.trayAnchors.length,`geometry ${id}: invalid piece count`);
  check(layout.connectorDepth>0&&layout.connectorDepth<.18,`geometry ${id}: connector depth may intersect adjacent edges`);
}
for(const level of levels){
  try{
    const built=buildChallenge(geometry,level),box=built.imageBox;
    unique(built.pieces,`level ${level.id} piece`);
    const edges=new Map();
    let area=0;
    const near=(a,b)=>Math.abs(a-b)<.01;
    for(const piece of built.pieces){
      const points=polygonPoints(piece);
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length];
        check(a.every(Number.isFinite),`level ${level.id}: non-finite polygon vertex`);
        check(a[0]>=box.x-.01&&a[0]<=box.x+box.width+.01&&a[1]>=box.y-.01&&a[1]<=box.y+box.height+.01,`level ${level.id}: vertex outside image`);
        area+=(a[0]*b[1]-b[0]*a[1])/2;
        const key=[a.join(','),b.join(',')].sort().join('|');
        const record=edges.get(key)||{count:0,a,b};record.count++;edges.set(key,record);
        const angle=piece.initialRotation*Math.PI/180,dx=a[0]-piece.center[0],dy=a[1]-piece.center[1];
        const x=piece.center[0]+dx*Math.cos(angle)-dy*Math.sin(angle)+piece.initialPosition[0];
        const y=piece.center[1]+dx*Math.sin(angle)+dy*Math.cos(angle)+piece.initialPosition[1];
        check(x>=0&&x<=built.viewBox[2]&&y>=0&&y<=built.viewBox[3],`level ${level.id}: initial piece ${piece.id} is clipped by viewBox`);
      }
    }
    check(Math.abs(area-box.width*box.height)<box.width*box.height*.0001,`level ${level.id}: polygons do not cover the image area`);
    for(const {count,a,b} of edges.values()){
      const outer=(near(a[0],box.x)&&near(b[0],box.x))||(near(a[0],box.x+box.width)&&near(b[0],box.x+box.width))||(near(a[1],box.y)&&near(b[1],box.y))||(near(a[1],box.y+box.height)&&near(b[1],box.y+box.height));
      check(count===(outer?1:2),`level ${level.id}: polygon edges are not shared exactly`);
    }
  }catch(error){check(false,`level ${level.id}: ${error.message}`);}
}

if(errors.length){
  for(const error of errors)console.error(`- ${error}`);
  process.exitCode=1;
}else{
  console.log(`Content valid: ${chapters.length} chapters, ${patterns.length} patterns, ${levels.length} levels, ${Object.keys(styles).length} style records.`);
}
