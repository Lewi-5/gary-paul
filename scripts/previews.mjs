// From final/, run with Node and sharp installed to refresh the walk previews.
import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {collection,allWorks} from '../collection.js';

const size=384, gutter=4;
for(const [area,entries] of Object.entries(collection)){
  const cols=Math.ceil(Math.sqrt(entries.length)), rows=Math.ceil(entries.length/cols);
  const layers=[];
  for(const [i,[file]] of entries.entries()){
    const input=await sharp('public/paintings/'+file).autoOrient()
      .resize(size-2*gutter,size-2*gutter,{fit:'fill'})
      .extend({top:gutter,bottom:gutter,left:gutter,right:gutter,extendWith:'copy'})
      .png().toBuffer();
    layers.push({input,left:(i%cols)*size,top:Math.floor(i/cols)*size});
  }
  await sharp({create:{width:cols*size,height:rows*size,channels:3,background:'#302c24'}})
    .composite(layers).webp({quality:84}).toFile('exhibition/'+area+'.webp');
}

// Sized for the scrolling wall. Full-resolution sources stay in paintings/.
for(const [file] of allWorks){
  await mkdir('public/previews/'+file.split('/')[0],{recursive:true});
  await sharp('public/paintings/'+file).autoOrient()
    .resize({width:800,height:960,fit:'inside',withoutEnlargement:true})
    .webp({quality:82}).toFile('public/previews/'+file+'.webp');
}
