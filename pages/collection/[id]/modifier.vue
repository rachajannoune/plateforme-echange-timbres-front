<script setup lang="ts">
import type {
    EtatTimbre,
    RareteTimbre,
} from '~/types/timbre'

definePageMeta({
    middleware: 'auth',
})
interface FormulaireTimbre {
    titre: string
    theme: string
    pays: string
    annee: number | ''
    valeurFaciale: string
    coteEstimee: number | ''
    couleurImpression: string
    rarete: RareteTimbre
    etat: EtatTimbre
    referenceCatalogue: string
}

const route = useRoute()
const authStore = useAuthStore()

const id =
    typeof route.params.id === 'string'
        ? route.params.id
        : ''

if (!id.trim()) {
    throw createError({
        statusCode: 400,
        statusMessage: 'Identifiant du timbre invalide.',
    })
}
const {
    data: timbre,
    status,
    error,
    refresh,
} = await useTimbre(id)
if (error.value) {
    const codeErreur = error.value.statusCode ?? 500

    throw createError({
        statusCode: codeErreur,
        statusMessage:
            codeErreur === 404
                ? 'Timbre introuvable.'
                : 'Impossible de charger le timbre.',
    })
}

if (!timbre.value) {
    throw createError({
        statusCode: 500,
        statusMessage: 'Le chargement n’a retourné aucune donnée de timbre.',
    })
}

if (!authStore.utilisateur) {
    throw createError({
        statusCode: 401,
        statusMessage: 'Connectez-vous pour modifier ce timbre.',
    })
}

if (timbre.value.proprietaireId !== authStore.utilisateur.id) {
    throw createError({
        statusCode: 403,
        statusMessage: 'Vous ne pouvez modifier que vos propres timbres.',
    })
}

if (
    timbre.value.statut !== 'DISPONIBLE' &&
    timbre.value.statut !== 'SUSPENDU'
) {
    throw createError({
        statusCode: 409,
        statusMessage: 'Ce timbre ne peut pas être modifié dans son état actuel.',
    })
}
const formulaire = reactive<FormulaireTimbre>({
    titre: timbre.value.titre,
    theme: timbre.value.theme,
    pays: timbre.value.pays,
    annee: timbre.value.annee,
    valeurFaciale: timbre.value.valeurFaciale,
    coteEstimee: timbre.value.coteEstimee,
    couleurImpression: timbre.value.couleurImpression,
    rarete: timbre.value.rarete,
    etat: timbre.value.etat,
    referenceCatalogue: timbre.value.referenceCatalogue ?? '',
})
type ErreursFormulaire = Partial<Record<keyof FormulaireTimbre, string>>

const erreursFormulaire = ref<ErreursFormulaire>({})
const erreurEnvoi = ref('')
const envoiEnCours = ref(false)
const modificationEnregistree = ref(false)
const { modifierTimbre } = useModifierTimbre()

function validerFormulaire(): boolean {
    const erreurs: ErreursFormulaire = {}

    const champsObligatoires = [
        { nom: 'titre', label: 'titre' },
        { nom: 'theme', label: 'thème' },
        { nom: 'pays', label: 'pays' },
        { nom: 'valeurFaciale', label: 'valeur faciale' },
    ] as const

    for (const champ of champsObligatoires) {
        if (!formulaire[champ.nom].trim()) {
            erreurs[champ.nom] = `Renseignez le champ « ${champ.label} ».`
        }
    }

    if (
        typeof formulaire.annee !== 'number' ||
        !Number.isInteger(formulaire.annee) ||
        formulaire.annee <= 0
    ) {
        erreurs.annee = 'Saisissez une année entière supérieure à zéro.'
    }

    if (
        typeof formulaire.coteEstimee !== 'number' ||
        !Number.isInteger(formulaire.coteEstimee) ||
        formulaire.coteEstimee < 0
    ) {
        erreurs.coteEstimee =
            'Saisissez une cote entière supérieure ou égale à zéro.'
    }

    if (!/^#[0-9a-f]{6}$/i.test(formulaire.couleurImpression)) {
        erreurs.couleurImpression = 'Choisissez une couleur valide.'
    }

    const raretesValides: RareteTimbre[] = [
        'COURANT',
        'RECHERCHE',
        'RARE',
    ]

    if (!raretesValides.includes(formulaire.rarete)) {
        erreurs.rarete = 'Choisissez une rareté valide.'
    }

    const etatsValides: EtatTimbre[] = [
        'NEUF',
        'NEUF_SANS_GOMME',
        'OBLITERE',
    ]

    if (!etatsValides.includes(formulaire.etat)) {
        erreurs.etat = 'Choisissez un état valide.'
    }

    erreursFormulaire.value = erreurs

    return Object.keys(erreurs).length === 0
}
async function soumettre() {
    if (envoiEnCours.value || modificationEnregistree.value) {
        return
    }

    erreurEnvoi.value = ''

    if (!validerFormulaire()) {
        return
    }

    const annee = formulaire.annee
    const coteEstimee = formulaire.coteEstimee

    if (annee === '' || coteEstimee === '') {
        erreurEnvoi.value = 'Renseignez l’année et la cote estimée.'
        return
    }

    const donnees = {
        titre: formulaire.titre.trim(),
        theme: formulaire.theme.trim(),
        pays: formulaire.pays.trim(),
        annee,
        valeurFaciale: formulaire.valeurFaciale.trim(),
        coteEstimee,
        couleurImpression: formulaire.couleurImpression,
        rarete: formulaire.rarete,
        etat: formulaire.etat,
        referenceCatalogue: formulaire.referenceCatalogue.trim() || null,
    }

    envoiEnCours.value = true

    try {
        await modifierTimbre(id, donnees)
        modificationEnregistree.value = true
    } catch (error: unknown) {
        erreurEnvoi.value =
            'Impossible de modifier le timbre. Veuillez réessayer.'

        if (
            typeof error === 'object' &&
            error !== null &&
            'data' in error
        ) {
            const details = error.data

            if (
                typeof details === 'object' &&
                details !== null &&
                'message' in details &&
                typeof details.message === 'string' &&
                details.message.trim()
            ) {
                erreurEnvoi.value = details.message
            }
        }

        return
    } finally {
        envoiEnCours.value = false
    }

    clearNuxtData('mes-timbres')

    try {
        await refresh()
    } catch {
        erreurEnvoi.value =
            'La modification est enregistrée, mais le rechargement de la fiche a échoué. Retournez à Ma collection.'
        return
    }

    if (error.value) {
        erreurEnvoi.value =
            'La modification est enregistrée, mais le rechargement de la fiche a échoué. Retournez à Ma collection.'
        return
    }

    try {
        await navigateTo('/collection')
    } catch {
        erreurEnvoi.value =
            'La modification est enregistrée, mais le retour a échoué. Utilisez le lien vers Ma collection.'
    }
}
</script>
<template>
    <main class="min-h-screen bg-[#FAF9F5] text-[#16223D]">
        <section class="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <NuxtLink to="/collection" class="text-sm font-semibold text-[#16296B] underline-offset-4 hover:underline">
                ← Retour à ma collection
            </NuxtLink>

            <div class="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
                <form novalidate class="rounded-2xl border border-[#E4DED3] bg-white p-5 shadow-sm sm:p-7"
                    :aria-busy="envoiEnCours" @submit.prevent="soumettre">
                    <header class="mb-7">
                        <p class="text-xs font-bold uppercase tracking-widest text-[#1A4FB0]">
                            Ma collection
                        </p>

                        <h1 class="mt-2 text-2xl font-extrabold">
                            Modifier mon timbre
                        </h1>

                        <p class="mt-3 text-sm leading-6 text-[#657084]">
                            Corrigez les informations de votre timbre.
                            Les champs marqués d’un * sont obligatoires.
                        </p>
                    </header>

                    <p v-if="modificationEnregistree" role="status"
                        class="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                        Les modifications ont été enregistrées.
                    </p>

                    <p v-if="erreurEnvoi" role="alert"
                        class="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {{ erreurEnvoi }}
                    </p>

                    <fieldset :disabled="envoiEnCours || modificationEnregistree" class="min-w-0">
                        <legend class="sr-only">
                            Informations du timbre
                        </legend>

                        <div class="grid gap-5 sm:grid-cols-2">
                            <div v-for="champ in [
                                { nom: 'titre', label: 'Titre du timbre' },
                                { nom: 'theme', label: 'Thème' },
                                { nom: 'pays', label: 'Pays' },
                                { nom: 'valeurFaciale', label: 'Valeur faciale' },
                            ] as const" :key="champ.nom" :class="{
                                    'sm:col-span-2': champ.nom === 'titre',
                                }">
                                <label :for="champ.nom" class="label-champ">
                                    {{ champ.label }} *
                                </label>

                                <input :id="champ.nom" v-model="formulaire[champ.nom]" type="text" required
                                    :aria-invalid="Boolean(erreursFormulaire[champ.nom])
                                        " :aria-describedby="`erreur-${champ.nom}`" class="champ">

                                <p :id="`erreur-${champ.nom}`" class="erreur">
                                    {{ erreursFormulaire[champ.nom] }}
                                </p>
                            </div>

                            <div v-for="champ in [
                                {
                                    nom: 'annee',
                                    label: 'Année',
                                    minimum: 1,
                                },
                                {
                                    nom: 'coteEstimee',
                                    label: 'Cote estimée (€)',
                                    minimum: 0,
                                },
                            ] as const" :key="champ.nom">
                                <label :for="champ.nom" class="label-champ">
                                    {{ champ.label }} *
                                </label>

                                <input :id="champ.nom" v-model.number="formulaire[champ.nom]" type="number"
                                    :min="champ.minimum" step="1" required :aria-invalid="Boolean(erreursFormulaire[champ.nom])
                                        " :aria-describedby="`erreur-${champ.nom}`" class="champ">

                                <p :id="`erreur-${champ.nom}`" class="erreur">
                                    {{ erreursFormulaire[champ.nom] }}
                                </p>
                            </div>

                            <div class="sm:col-span-2">
                                <label for="couleurImpression" class="label-champ">
                                    Couleur d’impression *
                                </label>

                                <p id="aide-couleur" class="mb-3 text-xs leading-5 text-[#657084]">
                                    Indiquez la couleur principale du timbre.
                                    Ce choix ne modifie pas les photos.
                                </p>

                                <div class="flex items-center gap-3">
                                    <input id="couleurImpression" v-model="formulaire.couleurImpression" type="color"
                                        required :aria-invalid="Boolean(
                                            erreursFormulaire.couleurImpression
                                        )
                                            " aria-describedby="aide-couleur erreur-couleur"
                                        class="h-11 w-14 cursor-pointer rounded-xl border border-[#DDD7CA] bg-white p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B]">

                                    <span class="text-sm uppercase text-[#657084]">
                                        {{ formulaire.couleurImpression }}
                                    </span>
                                </div>

                                <p id="erreur-couleur" class="erreur">
                                    {{ erreursFormulaire.couleurImpression }}
                                </p>
                            </div>

                            <div>
                                <label for="rarete" class="label-champ">
                                    Rareté *
                                </label>

                                <select id="rarete" v-model="formulaire.rarete" required :aria-invalid="Boolean(erreursFormulaire.rarete)
                                    " aria-describedby="erreur-rarete" class="champ">
                                    <option value="COURANT">Courant</option>
                                    <option value="RECHERCHE">Recherché</option>
                                    <option value="RARE">Rare</option>
                                </select>

                                <p id="erreur-rarete" class="erreur">
                                    {{ erreursFormulaire.rarete }}
                                </p>
                            </div>

                            <div>
                                <label for="etat" class="label-champ">
                                    État *
                                </label>

                                <select id="etat" v-model="formulaire.etat" required :aria-invalid="Boolean(erreursFormulaire.etat)
                                    " aria-describedby="erreur-etat" class="champ">
                                    <option value="NEUF">Neuf</option>
                                    <option value="NEUF_SANS_GOMME">
                                        Neuf sans gomme
                                    </option>
                                    <option value="OBLITERE">Oblitéré</option>
                                </select>

                                <p id="erreur-etat" class="erreur">
                                    {{ erreursFormulaire.etat }}
                                </p>
                            </div>

                            <div class="sm:col-span-2">
                                <label for="referenceCatalogue" class="label-champ">
                                    Référence catalogue (facultatif)
                                </label>

                                <input id="referenceCatalogue" v-model="formulaire.referenceCatalogue" type="text"
                                    placeholder="Ex. : Yvert et Tellier n° 127a" aria-describedby="aide-reference"
                                    class="champ">

                                <p id="aide-reference" class="mt-2 text-xs leading-5 text-[#657084]">
                                    Videz ce champ pour supprimer la référence
                                    actuelle.
                                </p>
                            </div>
                        </div>

                        <p v-if="Object.keys(erreursFormulaire).length" role="alert"
                            class="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
                            Corrigez les champs signalés avant d’enregistrer.
                        </p>
                    </fieldset>

                    <div class="mt-7 flex flex-wrap justify-end gap-3 border-t border-[#EEE9DF] pt-5">
                        <button type="button" :disabled="envoiEnCours"
                            class="rounded-xl border border-[#DDD7CA] bg-white px-5 py-3 text-sm font-bold transition hover:bg-[#FAF9F5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B] disabled:cursor-not-allowed disabled:opacity-50"
                            @click="navigateTo('/collection')">
                            {{
                                modificationEnregistree
                                    ? 'Retour à ma collection'
                                    : 'Annuler'
                            }}
                        </button>

                        <button type="submit" :disabled="envoiEnCours || modificationEnregistree
                            "
                            class="rounded-xl bg-[#FFCD00] px-5 py-3 text-sm font-bold transition hover:bg-[#F4C400] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B] disabled:cursor-not-allowed disabled:opacity-60">
                            {{
                                envoiEnCours
                                    ? 'Enregistrement…'
                                    : modificationEnregistree
                                        ? 'Modifications enregistrées'
                                        : 'Enregistrer les modifications'
                            }}
                        </button>
                    </div>

                    <p role="status" class="sr-only">
                        {{ envoiEnCours ? 'Enregistrement en cours.' : '' }}
                    </p>
                </form>

                <aside aria-labelledby="titre-photos"
                    class="rounded-2xl border border-[#E4DED3] bg-white p-5 shadow-sm lg:sticky lg:top-24">
                    <h2 id="titre-photos" class="text-xs font-bold uppercase tracking-widest text-[#1A4FB0]">
                        Photos actuelles
                    </h2>

                    <p v-if="timbre && timbre.photos.length > 0" class="mb-5 mt-3 text-xs leading-5 text-[#657084]">
                        Photos en consultation uniquement.
                    </p>

                    <template v-if="timbre">
                        <TimbresTimbrePhotos v-if="timbre.photos.length" :timbre="timbre" compact />

                        <div v-else
                            class="rounded-xl border border-dashed border-[#DDD7CA] bg-[#FAF9F5] px-5 py-10 text-center text-sm text-[#657084]">
                            Photo non disponible
                        </div>
                    </template>

                    <p v-else class="rounded-xl bg-[#FAF9F5] p-5 text-sm text-[#657084]">
                        Les photos ne sont pas disponibles actuellement.
                    </p>
                </aside>
            </div>
        </section>
    </main>
</template>

<style scoped>
.label-champ {
    @apply mb-2 block text-sm font-bold text-[#16223D];
}

.champ {
    @apply w-full rounded-xl border border-[#DDD7CA] bg-white px-3 py-2.5 text-sm text-[#16223D] placeholder:text-slate-400;
}

.champ:focus {
    @apply border-[#1A4FB0] outline-none ring-2 ring-blue-100;
}

.champ[aria-invalid="true"] {
    @apply border-red-500;
}

.champ:disabled {
    @apply cursor-not-allowed bg-[#F8F7F3] text-[#657084];
}

.erreur {
    @apply mt-1 text-xs leading-5 text-red-700;
}
</style>