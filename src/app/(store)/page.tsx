import { BOX_MODELS } from '@/config/app';
import { HeroSection } from '@/features/storefront/components/hero-section';
import { HowItWorks } from '@/features/storefront/components/how-it-works';
import { MaterialComparison } from '@/features/storefront/components/material-comparison';
import { ModelCard } from '@/features/storefront/components/model-card';
import { StoreFaq } from '@/features/storefront/components/store-faq';
import { TrustBar } from '@/features/storefront/components/trust-bar';
import { UseCasePresets } from '@/features/storefront/components/use-case-presets';
import { getActiveMaterialsServer } from '@/lib/supabase/catalog-server';

export const dynamic = 'force-dynamic';

export default async function StoreHomePage() {
  const materials = await getActiveMaterialsServer();

  const modelsWithLivePrice = BOX_MODELS.map((model) => {
    const compatible = materials.filter((m) => model.supportedCadTypes.includes(m.cadType));
    const minPrice =
      compatible.length > 0
        ? Math.min(...compatible.map((m) => m.minUnitPrice))
        : model.startingPriceBrl;
    return {
      ...model,
      startingPriceBrl: minPrice,
    };
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
      <HeroSection />
      <TrustBar />

      <section id="modelos" className="mt-12">
        <h2 className="text-2xl font-extrabold tracking-tight text-ink">
          Escolha um modelo para personalizar
        </h2>
        <p className="mt-1 text-sm text-muted">
          Todos os modelos aceitam medidas livres em centímetros e gravação a laser nas 5 faces.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {modelsWithLivePrice.map((model) => (
            <ModelCard key={model.slug} model={model} />
          ))}
        </div>
      </section>

      <UseCasePresets />
      <MaterialComparison />
      <HowItWorks />
      <StoreFaq />
    </main>
  );
}
