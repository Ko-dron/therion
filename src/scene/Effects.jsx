import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

/**
 * Post-processing: ambient occlusion for contact shadows (Ultra / High),
 * bloom on anything brighter than white (light strips, headlights),
 * a light vignette and AgX tone mapping. Balanced has no multisampling, so it
 * smooths edges with SMAA at the end instead.
 */
export function Effects({ tier }) {
  if (tier.ao) {
    return (
      <EffectComposer multisampling={tier.msaa} enableNormalPass={false}>
        <N8AO halfRes aoRadius={0.7} distanceFalloff={1} intensity={2.2} />
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.15} intensity={0.55} />
        <Vignette offset={0.25} darkness={0.72} />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    )
  }

  return (
    <EffectComposer multisampling={tier.msaa} enableNormalPass={false}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.15} intensity={0.55} />
      <Vignette offset={0.25} darkness={0.72} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      {tier.smaa && <SMAA />}
    </EffectComposer>
  )
}
