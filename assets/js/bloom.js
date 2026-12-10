import * as T from 'three';

// Extract bright fragments into a quarter-size buffer. Only emissive highlights bloom.
export function createBloom(renderer) {
  const target = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
  const main = target(),
    blur = target(),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const common = {
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  };
  const filter = new T.ShaderMaterial({
    ...common,
    uniforms: { source: { value: main.texture }, pixel: { value: new T.Vector2() } },
    fragmentShader: `varying vec2 v;uniform sampler2D source;uniform vec2 pixel;
      void main(){vec3 total=vec3(0.);float weights=0.;
      for(int x=-2;x<=2;x++){for(int y=-2;y<=2;y++){vec2 d=vec2(float(x),float(y));float w=exp(-dot(d,d)*.27);
      vec3 c=texture2D(source,v+d*pixel*3.).rgb;float peak=max(c.r,max(c.g,c.b));total+=c*max(0.,peak-1.45)/max(peak,.01)*w;weights+=w;}}
      gl_FragColor=vec4(total/weights,1.);}`,
  });
  const combine = new T.ShaderMaterial({
    ...common,
    uniforms: { source: { value: main.texture }, light: { value: blur.texture } },
    fragmentShader: `varying vec2 v;uniform sampler2D source,light;void main(){
      gl_FragColor=vec4(texture2D(source,v).rgb+texture2D(light,v).rgb*.47,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), filter);
  scene.add(quad);
  return {
    resize(w, h) {
      main.setSize(w, h);
      blur.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
      filter.uniforms.pixel.value.set(1 / w, 1 / h);
    },
    render(world, cam) {
      renderer.setRenderTarget(main);
      renderer.render(world, cam);
      quad.material = filter;
      renderer.setRenderTarget(blur);
      renderer.render(scene, camera);
      quad.material = combine;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      main.dispose();
      blur.dispose();
      filter.dispose();
      combine.dispose();
      quad.geometry.dispose();
    },
  };
}
