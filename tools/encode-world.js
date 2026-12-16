import sharp from 'sharp'

// Only re-encode the source art. Map coordinates and all alpha values of
// the cottage sprites must survive without any change in dimensions.
for(const name of ['clearing','cottages','glade']){
  const result=await sharp('public/'+name+'.png')
    .webp({quality:name==='glade'?88:90,effort:6,smartSubsample:true})
    .toFile('public/'+name+'.webp')
  console.log(name,result.width,result.height,result.size)
}
