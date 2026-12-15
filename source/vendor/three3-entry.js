export * from 'three/webgpu'; // core + WebGPURenderer (WebGL2 fallback backend) + node materials — one copy of every class (build-three3.js aliases bare 'three' here)
export * as TSL from 'three/tsl'; // Fn, uniform, mrt, pass, … (engine code: const T3 = THREE3, {Fn, uniform} = T3.TSL)
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; // no Draco / KTX2 (no wasm side files; iOS serves index.html only)
export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; // wasm inlined as base64 inside the module
export * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
export * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
export { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
export { ao } from 'three/addons/tsl/display/GTAONode.js';
export { ssr } from 'three/addons/tsl/display/SSRNode.js';
export { traa } from 'three/addons/tsl/display/TRAANode.js';
export { taau } from 'three/addons/tsl/display/TAAUNode.js';
export { fxaa } from 'three/addons/tsl/display/FXAANode.js';
export { smaa } from 'three/addons/tsl/display/SMAANode.js';
export { bloom } from 'three/addons/tsl/display/BloomNode.js';
export { godrays } from 'three/addons/tsl/display/GodraysNode.js';
export { lensflare } from 'three/addons/tsl/display/LensflareNode.js';
export { lensDirt } from 'three/addons/tsl/display/lensDirt.js';
export { film } from 'three/addons/tsl/display/FilmNode.js';
export { lut3D } from 'three/addons/tsl/display/Lut3DNode.js';
export { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
export { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
export { chromaticAberration } from 'three/addons/tsl/display/ChromaticAberrationNode.js'; // DESIGN §2.1/§2.3 t9+ (P08)
export { temporalReproject } from 'three/addons/tsl/display/TemporalReprojectNode.js'; // DESIGN §2.1 cloud reprojection t8+ (P07)
