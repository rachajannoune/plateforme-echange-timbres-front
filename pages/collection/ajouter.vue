<script setup lang="ts">
import type {
    EtatTimbre,
    FaceTimbre,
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

type ErreursFormulaire = Partial<Record<keyof FormulaireTimbre, string>>

const formulaire = reactive<FormulaireTimbre>({
    titre: '',
    theme: '',
    pays: '',
    annee: '',
    valeurFaciale: '',
    coteEstimee: '',
    couleurImpression: '#1F7A52',
    rarete: 'COURANT',
    etat: 'NEUF',
    referenceCatalogue: '',
})

const champsTexte = [
    { nom: 'titre', label: 'Titre du timbre', exemple: 'Ex. : Marianne de l’avenir' },
    { nom: 'theme', label: 'Thème', exemple: 'Ex. : Patrimoine' },
    { nom: 'pays', label: 'Pays', exemple: 'Ex. : France' },
    { nom: 'valeurFaciale', label: 'Valeur faciale', exemple: 'Ex. : 1,50 €' },
    {
        nom: 'referenceCatalogue',
        label: 'Référence catalogue',
        exemple: 'Ex. : Yvert n° 1234',
    },
] as const

const champsNumeriques = [
    { nom: 'annee', label: 'Année', minimum: 1, exemple: 'Ex. : 2023' },
    {
        nom: 'coteEstimee',
        label: 'Cote estimée (€)',
        minimum: 0,
        exemple: 'Ex. : 12',
    },
] as const

const raretes: { valeur: RareteTimbre; label: string; niveau: number }[] = [
    { valeur: 'COURANT', label: 'Courant', niveau: 1 },
    { valeur: 'RECHERCHE', label: 'Recherché', niveau: 2 },
    { valeur: 'RARE', label: 'Rare', niveau: 3 },
]

const etats: { valeur: EtatTimbre; label: string }[] = [
    { valeur: 'NEUF', label: 'Neuf' },
    { valeur: 'NEUF_SANS_GOMME', label: 'Neuf sans gomme' },
    { valeur: 'OBLITERE', label: 'Oblitéré' },
]

const couleurs = [
    { valeur: '#1F7A52', label: 'Vert' },
    { valeur: '#285D91', label: 'Bleu' },
    { valeur: '#B54730', label: 'Orange' },
    { valeur: '#805F35', label: 'Brun' },
    { valeur: '#655096', label: 'Violet' },
    { valeur: '#A63732', label: 'Rouge' },
    { valeur: '#117F78', label: 'Turquoise' },
    { valeur: '#374F69', label: 'Bleu ardoise' },
]

const faces: FaceTimbre[] = ['RECTO', 'VERSO']
const photoRecto = ref<File | null>(null)
const photoVerso = ref<File | null>(null)
const apercuRecto = ref('')
const apercuVerso = ref('')
const faceSelectionnee = ref<FaceTimbre>('RECTO')

const erreursPhotos = reactive<Record<FaceTimbre, string>>({
    RECTO: '',
    VERSO: '',
})

const erreursFormulaire = ref<ErreursFormulaire>({})
const erreurEnvoi = ref('')
const envoiEnCours = ref(false)
const timbreCree = ref(false)

const { creerTimbre } = useCreerTimbre()

const apercus = computed(() => ({
    RECTO: apercuRecto.value,
    VERSO: apercuVerso.value,
}))

const champsPhotos = ref<HTMLInputElement[]>([])

async function supprimerPhoto(face: FaceTimbre): Promise<void> {
    if (formulaireBloque.value) {
        return
    }

    const photo = face === 'RECTO' ? photoRecto : photoVerso
    const apercu = face === 'RECTO' ? apercuRecto : apercuVerso

    if (apercu.value) {
        URL.revokeObjectURL(apercu.value)
    }

    photo.value = null
    apercu.value = ''
    erreursPhotos[face] = ''

    faceSelectionnee.value = photoRecto.value
        ? 'RECTO'
        : photoVerso.value
            ? 'VERSO'
            : 'RECTO'

    const champ = champsPhotos.value.find(
        input => input.id === `photo-${face}`,
    )

    if (champ) {
        champ.value = ''
        await nextTick()
        champ.focus()
    }
}

const peutRetourner = computed(() => {
    return Boolean(apercuRecto.value && apercuVerso.value)
})

const faceAffichee = computed<FaceTimbre>(() => {
    if (peutRetourner.value) {
        return faceSelectionnee.value
    }

    return apercuVerso.value && !apercuRecto.value ? 'VERSO' : 'RECTO'
})

const formulaireBloque = computed(() => {
    return envoiEnCours.value || timbreCree.value
})

function retournerTimbre(): void {
    if (!peutRetourner.value || formulaireBloque.value) {
        return
    }

    faceSelectionnee.value =
        faceAffichee.value === 'RECTO' ? 'VERSO' : 'RECTO'
}

function selectionnerPhoto(event: Event, face: FaceTimbre): void {
    const input = event.currentTarget

    if (!(input instanceof HTMLInputElement)) {
        throw new TypeError('La sélection doit provenir d’un champ input.')
    }

    const photo = face === 'RECTO' ? photoRecto : photoVerso
    const apercu = face === 'RECTO' ? apercuRecto : apercuVerso

    erreursPhotos[face] = ''

    if (apercu.value) {
        URL.revokeObjectURL(apercu.value)
    }

    apercu.value = ''
    photo.value = null

    const fichier = input.files?.[0] ?? null

    if (!fichier) {
        return
    }

    const formatsAutorises = ['image/jpeg', 'image/png', 'image/webp']

    if (!formatsAutorises.includes(fichier.type)) {
        erreursPhotos[face] = 'Choisissez une image JPEG, PNG ou WebP.'
        input.value = ''
        return
    }

    if (fichier.size === 0 || fichier.size > 5 * 1024 * 1024) {
        erreursPhotos[face] = 'La photo doit être non vide et ne pas dépasser 5 Mio.'
        input.value = ''
        return
    }

    photo.value = fichier
    apercu.value = URL.createObjectURL(fichier)

    // Le recto reste visible lorsque le verso est ajouté en deuxième.
    if (face === 'RECTO' || !photoRecto.value) {
        faceSelectionnee.value = face
    }
}

onBeforeUnmount(() => {
    if (apercuRecto.value) {
        URL.revokeObjectURL(apercuRecto.value)
    }

    if (apercuVerso.value) {
        URL.revokeObjectURL(apercuVerso.value)
    }
})

function validerFormulaire(): boolean {
    const erreurs: ErreursFormulaire = {}

    for (const champ of champsTexte) {
        if (
            champ.nom !== 'referenceCatalogue' &&
            !formulaire[champ.nom].trim()
        ) {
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
        erreurs.coteEstimee = 'Saisissez une cote entière supérieure ou égale à zéro.'
    }

    if (!/^#[0-9a-f]{6}$/i.test(formulaire.couleurImpression)) {
        erreurs.couleurImpression = 'Choisissez une couleur valide.'
    }

    if (!raretes.some(rarete => rarete.valeur === formulaire.rarete)) {
        erreurs.rarete = 'Choisissez une rareté valide.'
    }

    if (!etats.some(etat => etat.valeur === formulaire.etat)) {
        erreurs.etat = 'Choisissez un état valide.'
    }

    if (!photoRecto.value && !erreursPhotos.RECTO) {
        erreursPhotos.RECTO = 'Ajoutez une photo recto.'
    }

    if (!photoVerso.value && !erreursPhotos.VERSO) {
        erreursPhotos.VERSO = 'Ajoutez une photo verso.'
    }

    erreursFormulaire.value = erreurs

    return Object.keys(erreurs).length === 0 &&
        !erreursPhotos.RECTO &&
        !erreursPhotos.VERSO
}

async function soumettre() {
    if (formulaireBloque.value) {
        return
    }

    erreurEnvoi.value = ''

    if (!validerFormulaire()) {
        return
    }

    const recto = photoRecto.value
    const verso = photoVerso.value
    const annee = formulaire.annee
    const coteEstimee = formulaire.coteEstimee

    if (!recto || !verso || annee === '' || coteEstimee === '') {
        erreurEnvoi.value = 'Complétez les champs et les deux photos.'
        return
    }

    const donnees = new FormData()

    for (const champ of champsTexte) {
        donnees.append(champ.nom, formulaire[champ.nom].trim())
    }

    donnees.append('annee', String(annee))
    donnees.append('coteEstimee', String(coteEstimee))
    donnees.append('couleurImpression', formulaire.couleurImpression)
    donnees.append('rarete', formulaire.rarete)
    donnees.append('etat', formulaire.etat)
    donnees.append('recto', recto)
    donnees.append('verso', verso)

    envoiEnCours.value = true

    try {
        await creerTimbre(donnees)
        timbreCree.value = true
    } catch (error: unknown) {
        erreurEnvoi.value = 'Impossible de créer le timbre. Veuillez réessayer.'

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
        await navigateTo('/collection')
    } catch {
        erreurEnvoi.value =
            'Le timbre est créé, mais le retour a échoué. Utilisez le lien « Retour à ma collection ».'
    }
}
</script>

<template>
    <main class="min-h-screen bg-[#FAF9F5] text-[#16223D]">
        <section class="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <NuxtLink to="/collection" class="text-sm font-semibold text-[#16296B] underline-offset-4 hover:underline">
                ← Retour à ma collection
            </NuxtLink>

            <div class="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                <form novalidate class="rounded-2xl border border-[#E4DED3] bg-white p-5 shadow-sm sm:p-7"
                    @submit.prevent="soumettre">
                    <header class="mb-7">
                        <p class="text-xs font-bold uppercase tracking-widest text-[#1A4FB0]">
                            Nouveau timbre
                        </p>

                        <h1 class="mt-2 text-2xl font-extrabold">
                            Ajouter un timbre à ma collection
                        </h1>

                        <p class="mt-3 text-sm leading-6 text-[#657084]">
                            Renseignez les informations de votre timbre.
                            Les champs marqués d’un * sont obligatoires.
                        </p>
                    </header>

                    <fieldset :disabled="formulaireBloque" class="min-w-0">
                        <legend class="sr-only">Caractéristiques du timbre</legend>

                        <div class="grid gap-5 sm:grid-cols-2">
                            <div v-for="champ in champsTexte" :key="champ.nom"
                                :class="{ 'sm:col-span-2': champ.nom === 'titre' }">
                                <label :for="champ.nom" class="label-champ">
                                    {{ champ.label }}
                                    {{ champ.nom === 'referenceCatalogue' ? '(facultatif)' : '*' }}
                                </label>

                                <input :id="champ.nom" v-model="formulaire[champ.nom]" type="text"
                                    :placeholder="champ.exemple" :required="champ.nom !== 'referenceCatalogue'"
                                    :aria-invalid="Boolean(erreursFormulaire[champ.nom])"
                                    :aria-describedby="`erreur-${champ.nom}`" class="champ">

                                <p :id="`erreur-${champ.nom}`" class="erreur">
                                    {{ erreursFormulaire[champ.nom] }}
                                </p>
                            </div>

                            <div v-for="champ in champsNumeriques" :key="champ.nom">
                                <label :for="champ.nom" class="label-champ">
                                    {{ champ.label }} *
                                </label>

                                <input :id="champ.nom" v-model.number="formulaire[champ.nom]" type="number"
                                    :min="champ.minimum" step="1" :placeholder="champ.exemple" required
                                    :aria-invalid="Boolean(erreursFormulaire[champ.nom])"
                                    :aria-describedby="`erreur-${champ.nom}`" class="champ">

                                <p :id="`erreur-${champ.nom}`" class="erreur">
                                    {{ erreursFormulaire[champ.nom] }}
                                </p>
                            </div>

                            <div class="sm:col-span-2">
                                <fieldset>
                                    <legend class="label-champ">Couleur d’impression *</legend>
                                    <p class="mb-3 text-xs leading-5 text-[#657084]">
                                        Indiquez la couleur principale du timbre.
                                        Ce choix ne modifie pas vos photos.
                                    </p>
                                    <div class="flex flex-wrap gap-3">
                                        <label v-for="couleur in couleurs" :key="couleur.valeur"
                                            class="relative cursor-pointer">
                                            <input v-model="formulaire.couleurImpression" type="radio" name="couleur"
                                                :value="couleur.valeur" :aria-label="couleur.label"
                                                class="peer sr-only">

                                            <span
                                                class="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-white shadow-sm ring-offset-2 peer-checked:ring-2 peer-checked:ring-[#16296B] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[#16296B]"
                                                :style="{ backgroundColor: couleur.valeur }">
                                                <span v-if="formulaire.couleurImpression === couleur.valeur"
                                                    aria-hidden="true" class="font-bold text-white">
                                                    ✓
                                                </span>
                                            </span>
                                        </label>

                                        <label class="inline-flex items-center gap-2 text-xs text-[#657084]">
                                            Autre
                                            <input v-model="formulaire.couleurImpression" type="color"
                                                aria-label="Choisir une autre couleur"
                                                class="h-9 w-10 cursor-pointer rounded-lg border border-[#DDD7CA] bg-white p-1">
                                        </label>
                                    </div>

                                    <p class="erreur">{{ erreursFormulaire.couleurImpression }}</p>
                                </fieldset>
                            </div>

                            <div class="sm:col-span-2">
                                <fieldset aria-describedby="erreur-rarete">
                                    <legend class="label-champ">Rareté *</legend>

                                    <div class="grid grid-cols-3 gap-2">
                                        <label v-for="rarete in raretes" :key="rarete.valeur"
                                            class="relative cursor-pointer">
                                            <input v-model="formulaire.rarete" type="radio" name="rarete"
                                                :value="rarete.valeur" class="peer sr-only">

                                            <span
                                                class="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-[#DDD7CA] px-2 py-3 text-xs peer-checked:border-[#1A4FB0] peer-checked:bg-blue-50 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#16296B]">
                                                <span aria-hidden="true" class="flex gap-1">
                                                    <span v-for="niveau in 3" :key="niveau"
                                                        class="h-1.5 w-1.5 rounded-full"
                                                        :class="niveau <= rarete.niveau ? 'bg-[#D9A900]' : 'bg-slate-200'" />
                                                </span>
                                                {{ rarete.label }}
                                            </span>
                                        </label>
                                    </div>

                                    <p id="erreur-rarete" class="erreur">
                                        {{ erreursFormulaire.rarete }}
                                    </p>
                                </fieldset>
                            </div>

                            <div class="sm:col-span-2">
                                <label for="etat" class="label-champ">État *</label>

                                <select id="etat" v-model="formulaire.etat" required
                                    :aria-invalid="Boolean(erreursFormulaire.etat)" aria-describedby="erreur-etat"
                                    class="champ">
                                    <option v-for="etat in etats" :key="etat.valeur" :value="etat.valeur">
                                        {{ etat.label }}
                                    </option>
                                </select>

                                <p id="erreur-etat" class="erreur">
                                    {{ erreursFormulaire.etat }}
                                </p>
                            </div>
                        </div>

                        <fieldset class="mt-6">
                            <legend class="label-champ">Photos recto et verso *</legend>

                            <p id="aide-photos" class="mb-3 text-xs leading-5 text-[#657084]">
                                JPEG, PNG ou WebP · 5 Mio maximum par photo.
                                Les deux faces sont obligatoires.
                            </p>

                            <div class="grid gap-3 sm:grid-cols-2">
                                <div v-for="face in faces" :key="face">
                                    <label :for="`photo-${face}`" class="mb-2 block text-sm font-bold">
                                        {{ face === 'RECTO' ? 'Recto' : 'Verso' }}
                                    </label>

                                    <input :id="`photo-${face}`" ref="champsPhotos" type="file" required
                                        accept="image/jpeg,image/png,image/webp"
                                        :aria-invalid="Boolean(erreursPhotos[face])"
                                        :aria-describedby="`aide-photos erreur-photo-${face}`"
                                        class="block w-full rounded-xl border border-dashed border-[#DDD7CA] bg-[#FAF9F5] p-3 text-xs text-[#657084] file:mb-2 file:mr-2 file:rounded-lg file:border-0 file:bg-[#FFF5BF] file:px-3 file:py-2 file:font-bold file:text-[#16296B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B]"
                                        @change="selectionnerPhoto($event, face)">

                                    <p :id="`erreur-photo-${face}`" aria-live="polite" class="erreur">
                                        {{ erreursPhotos[face] }}
                                    </p>
                                </div>
                            </div>
                        </fieldset>

                        <div v-if="Object.keys(erreursFormulaire).length" role="alert"
                            class="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
                            Corrigez les champs signalés avant d’envoyer le formulaire.
                        </div>

                        <p v-if="erreurEnvoi" role="alert"
                            class="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                            {{ erreurEnvoi }}
                        </p>

                        <div class="mt-7 flex flex-wrap justify-end gap-3 border-t border-[#EEE9DF] pt-5">
                            <button type="button"
                                class="rounded-xl border border-[#DDD7CA] bg-white px-5 py-3 text-sm font-bold disabled:opacity-50"
                                :disabled="formulaireBloque" @click="navigateTo('/collection')">
                                Annuler
                            </button>

                            <button type="submit" :disabled="formulaireBloque"
                                class="rounded-xl bg-[#FFCD00] px-5 py-3 text-sm font-bold transition hover:bg-[#F4C400] disabled:cursor-wait disabled:opacity-60">
                                {{
                                    envoiEnCours
                                        ? 'Enregistrement…'
                                        : timbreCree
                                            ? 'Timbre ajouté'
                                            : 'Ajouter le timbre'
                                }}
                            </button>
                        </div>
                    </fieldset>

                    <p role="status" class="sr-only">
                        {{ envoiEnCours ? 'Envoi en cours.' : '' }}
                    </p>
                </form>

                <aside aria-labelledby="titre-apercu"
                    class="rounded-2xl border border-[#E4DED3] bg-white p-6 shadow-sm lg:sticky lg:top-24">
                    <h2 id="titre-apercu" class="text-xs font-bold uppercase tracking-widest text-[#1A4FB0]">
                        Aperçu
                    </h2>

                    <div class="mt-6 flex justify-center">
                        <div class="relative">
                            <button type="button" :disabled="!peutRetourner || formulaireBloque" :aria-label="peutRetourner
                                ? `Afficher le ${faceAffichee === 'RECTO' ? 'verso' : 'recto'} du timbre`
                                : 'Aperçu du timbre'
                                "
                                class="scene-apercu block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#16296B]"
                                :class="{
                                    'cursor-pointer': peutRetourner && !formulaireBloque,
                                }" @click="retournerTimbre">
                                <span aria-hidden="true" class="timbre-pivot"
                                    :class="{ 'est-retourne': faceAffichee === 'VERSO' }">
                                    <span v-for="face in faces" :key="face" class="face-timbre"
                                        :class="{ 'face-verso': face === 'VERSO' }">
                                        <img v-if="apercus[face]" :src="apercus[face]" alt=""
                                            class="h-full w-full object-contain">

                                        <span v-else-if="face === 'RECTO'"
                                            class="flex h-full w-full flex-col justify-between border-[6px] border-dotted border-white p-4 text-white shadow-md"
                                            :style="{
                                                backgroundColor: formulaire.couleurImpression,
                                            }">
                                            <span class="text-left text-[9px] font-bold uppercase tracking-widest">
                                                {{ formulaire.pays.trim() || 'Pays' }}
                                            </span>

                                            <span class="text-center">
                                                <span class="block text-[9px] uppercase">
                                                    {{ formulaire.theme.trim() || 'Thème' }}
                                                </span>

                                                <span class="mt-2 block break-words text-sm font-bold">
                                                    {{ formulaire.titre.trim() || 'Titre du timbre' }}
                                                </span>
                                            </span>

                                            <span class="flex justify-between gap-2 text-[9px]">
                                                <span>
                                                    {{ formulaire.valeurFaciale || 'Valeur' }}
                                                </span>

                                                <span>
                                                    {{ formulaire.annee || 'Année' }}
                                                </span>
                                            </span>
                                        </span>

                                        <span v-else
                                            class="flex h-full items-center justify-center rounded-xl bg-[#F3F1EB] text-sm text-[#657084]">
                                            Photo verso
                                        </span>
                                    </span>
                                </span>
                            </button>

                            <button v-if="apercus[faceAffichee]" type="button" :disabled="formulaireBloque"
                                :aria-label="`Supprimer la photo ${faceAffichee.toLowerCase()}`"
                                :title="`Supprimer la photo ${faceAffichee.toLowerCase()}`"
                                class="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-red-100 bg-white text-red-600 shadow-md transition hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                @click="supprimerPhoto(faceAffichee)">
                                <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 24 24" fill="none"
                                    stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
                                    stroke-linejoin="round">
                                    <path d="M3 6h18" />
                                    <path d="M9 6V4h6v2" />
                                    <path d="m5 6 1 14h12l1-14" />
                                    <path d="M10 10v6M14 10v6" />
                                </svg>
                            </button>

                            <button v-if="peutRetourner" type="button" :disabled="formulaireBloque"
                                :aria-label="`Afficher le ${faceAffichee === 'RECTO' ? 'verso' : 'recto'} du timbre`"
                                title="Retourner le timbre"
                                class="absolute bottom-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4DED3] bg-white text-[#1A4FB0] shadow-md transition hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B] disabled:cursor-not-allowed disabled:opacity-50"
                                @click="retournerTimbre">
                                <svg aria-hidden="true" class="h-5 w-5" viewBox="0 0 24 24" fill="none"
                                    stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
                                    stroke-linejoin="round">
                                    <path d="M20 7h-9a6 6 0 0 0 0 12h6" />
                                    <path d="m16 3 4 4-4 4" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <p aria-live="polite" class="mt-5 text-center text-xs font-bold text-[#16296B]">
                        {{
                            apercus[faceAffichee]
                                ? faceAffichee === 'RECTO' ? 'Recto' : 'Verso'
                                : 'Aperçu illustratif — photo non ajoutée'
                        }}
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

.erreur {
    @apply mt-1 text-xs leading-5 text-red-700;
}

.scene-apercu {
    width: 190px;
    height: 260px;
    perspective: 1000px;
}

.timbre-pivot {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    transform-style: preserve-3d;
    transition: transform 0.6s ease;
}

.est-retourne {
    transform: rotateY(180deg);
}

.face-timbre {
    position: absolute;
    inset: 0;
    display: block;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
}

.face-verso {
    transform: rotateY(180deg);
}

@media (prefers-reduced-motion: reduce) {
    .timbre-pivot {
        transition: none;
    }
}
</style>