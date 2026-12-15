export const noise3D=`
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float folds(vec2 p){
    mat2 m=mat2(1.63,1.21,-1.21,1.63);
    return .54*noise(p)+.265*noise(m*p)+.13*noise(m*m*p)+.065*noise(m*m*m*p);
  }
`
