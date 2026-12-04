<script setup lang="ts">
import type {
    StatutTimbre,
    TimbreCollection,
} from '~/types/timbre'

definePageMeta({
    middleware: 'auth',
})

interface FiltresTimbres {
    page?: number
    statut?: StatutTimbre
}

const route = useRoute()
const router = useRouter()

const statutsAutorises: StatutTimbre[] = [
    'DISPONIBLE',
    'EN_ATTENTE',
    'RESERVE',
    'EN_ECHANGE',
    'SUSPENDU',
]

function lireFiltresDepuisUrl(): FiltresTimbres {
    const pageDemandee =
        typeof route.query.page === 'string'
            ? Number(route.query.page)
            : NaN

    const statut = statutsAutorises.find(
        element => element === route.query.statut
    )

    return {
        page:
            Number.isInteger(pageDemandee) && pageDemandee > 0
                ? pageDemandee
                : 1,
        statut,
    }
}

const filtres = reactive<FiltresTimbres>(
    lireFiltresDepuisUrl()
)

const {
    data,
    status,
    error,
    refresh,
} = useMesTimbres(filtres)

const { supprimerTimbre } = useSupprimerTimbre()

const timbreASupprimer = ref<TimbreCollection | null>(null)
const suppressionEnCours = ref(false)
const erreurSuppression = ref('')
const messageSucces = ref('')

const dialogueSuppression = ref<HTMLDialogElement | null>(null)
const titreCollection = ref<HTMLHeadingElement | null>(null)

const timbres = computed(() => {
    return data.value?.items ?? []
})

const collectionVide = computed(() => {
    return status.value === 'success' &&
        data.value?.total === 0 &&
        !filtres.statut
})

const totalPages = computed(() => {
    if (!data.value) {
        return 0
    }

    return Math.ceil(data.value.total / data.value.taille)
})

watch(
    () => route.query,
    () => {
        const nouveauxFiltres = lireFiltresDepuisUrl()

        filtres.page = nouveauxFiltres.page
        filtres.statut = nouveauxFiltres.statut
    }
)

watch(
    timbreASupprimer,
    (timbre) => {
        const dialogue = dialogueSuppression.value

        if (!dialogue) {
            return
        }

        if (timbre && !dialogue.open) {
            dialogue.showModal()
        } else if (!timbre && dialogue.open) {
            dialogue.close()
        }
    },
    { flush: 'post' }
)

function appliquerFiltres(nouveauxFiltres: FiltresTimbres) {
    return router.push({
        path: '/collection',
        query: nouveauxFiltres.statut
            ? { statut: nouveauxFiltres.statut }
            : {},
    })
}

function changerStatut(event: Event) {
    const select = event.currentTarget

    if (!(select instanceof HTMLSelectElement)) {
        throw new TypeError(
            'Le filtre doit provenir d’un élément select.'
        )
    }

    const statut = statutsAutorises.find(
        element => element === select.value
    )

    return appliquerFiltres({ statut })
}

function changerPage(page: number) {
    if (suppressionEnCours.value) {
        return
    }

    return router.push({
        path: '/collection',
        query: {
            ...route.query,
            page: String(page),
        },
    })
}

function demanderSuppression(timbre: TimbreCollection) {
    if (suppressionEnCours.value) {
        return
    }

    erreurSuppression.value = ''
    messageSucces.value = ''
    timbreASupprimer.value = timbre
}

function annulerSuppression() {
    if (suppressionEnCours.value) {
        return
    }

    timbreASupprimer.value = null
}

async function confirmerSuppression() {
    if (suppressionEnCours.value || !timbreASupprimer.value) {
        return
    }

    const timbre = timbreASupprimer.value

    erreurSuppression.value = ''
    messageSucces.value = ''
    suppressionEnCours.value = true

    try {
        await supprimerTimbre(timbre.id)
    } catch (erreur: unknown) {
        erreurSuppression.value =
            'Impossible de supprimer le timbre. Veuillez réessayer.'

        if (
            typeof erreur === 'object' &&
            erreur !== null &&
            'data' in erreur
        ) {
            const details = erreur.data

            if (
                typeof details === 'object' &&
                details !== null &&
                'message' in details &&
                typeof details.message === 'string' &&
                details.message.trim()
            ) {
                erreurSuppression.value = details.message
            }
        }

        suppressionEnCours.value = false
        return
    }

    timbreASupprimer.value = null
    messageSucces.value = 'Timbre supprimé avec succès.'

    try {
        await nextTick()
        titreCollection.value?.focus()

        await refresh()

        if (error.value || !data.value) {
            erreurSuppression.value =
                'Le timbre est supprimé, mais le rechargement a échoué. Veuillez actualiser la page.'
            return
        }

        const dernierePage = Math.max(
            1,
            Math.ceil(data.value.total / data.value.taille)
        )

        if ((filtres.page ?? 1) > dernierePage) {
            await router.replace({
                path: '/collection',
                query: {
                    ...route.query,
                    page: String(dernierePage),
                },
            })

            await nextTick()
            await refresh()

            if (error.value || !data.value) {
                erreurSuppression.value =
                    'Le timbre est supprimé, mais le chargement de la nouvelle page a échoué. Veuillez actualiser la page.'
            }
        }
    } catch {
        erreurSuppression.value =
            'Le timbre est supprimé, mais la mise à jour de la collection a échoué. Veuillez actualiser la page.'
    } finally {
        suppressionEnCours.value = false
    }
}
</script>

<template>
    <main class="min-h-screen bg-[#FAF9F5] text-[#16223D]">
        <section class="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <header
                class="mb-8 flex flex-wrap items-center justify-between gap-4"
            >
                <div>
                    <h1
                        ref="titreCollection"
                        tabindex="-1"
                        class="text-3xl font-extrabold focus:outline-none"
                    >
                        Ma collection
                    </h1>

                    <p
                        v-if="data && !error"
                        class="mt-2 text-sm text-[#717A8B]"
                    >
                        {{ data.total }}
                        {{ data.total === 1 ? 'timbre' : 'timbres' }}
                        {{
                            filtres.statut
                                ? 'correspondant au filtre'
                                : 'dans votre collection'
                        }}
                    </p>
                </div>

                <NuxtLink
                    v-if="!collectionVide"
                    to="/collection/ajouter"
                    class="bouton-principal"
                >
                    + Ajouter un timbre
                </NuxtLink>
            </header>

            <div role="status" aria-live="polite" aria-atomic="true">
                <Transition name="succes">
                    <div
                        v-if="messageSucces"
                        class="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"
                    >
                        <span
                            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"
                        >
                            <svg
                                aria-hidden="true"
                                class="h-6 w-6"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.5"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path
                                    class="coche-succes"
                                    d="m5 12 4 4L19 6"
                                />
                            </svg>
                        </span>

                        <p class="flex-1 text-sm font-semibold">
                            {{ messageSucces }}
                        </p>

                        <button
                            type="button"
                            aria-label="Fermer le message de succès"
                            class="rounded-lg px-2 py-1 text-xl hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700"
                            @click="messageSucces = ''"
                        >
                            <span aria-hidden="true">×</span>
                        </button>
                    </div>
                </Transition>
            </div>

            <p
                v-if="erreurSuppression && !timbreASupprimer"
                role="alert"
                class="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
                {{ erreurSuppression }}
            </p>

            <div
                v-if="!collectionVide"
                class="mb-6 rounded-2xl border border-[#E4DED3] bg-white p-4"
            >
                <label
                    for="filtre-statut"
                    class="mb-2 block text-xs font-bold uppercase tracking-wide text-[#717A8B]"
                >
                    Statut
                </label>

                <select
                    id="filtre-statut"
                    :value="filtres.statut ?? ''"
                    :disabled="suppressionEnCours"
                    class="w-full rounded-xl border border-[#DDD7CA] bg-white px-4 py-3 text-sm focus:border-[#1A4FB0] focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-50 sm:w-64"
                    @change="changerStatut"
                >
                    <option value="">Tous</option>
                    <option value="DISPONIBLE">Disponible</option>
                    <option value="EN_ATTENTE">En attente</option>
                    <option value="RESERVE">Réservé</option>
                    <option value="EN_ECHANGE">En échange</option>
                    <option value="SUSPENDU">Suspendu</option>
                </select>
            </div>

            <p
                v-if="status === 'pending'"
                role="status"
                class="py-12 text-center text-[#717A8B]"
            >
                Chargement de votre collection…
            </p>

            <div
                v-else-if="error"
                role="alert"
                class="rounded-2xl border border-red-200 bg-white p-8 text-center"
            >
                <p class="font-bold">
                    Impossible de charger votre collection.
                </p>

                <button
                    type="button"
                    class="bouton-principal mt-4"
                    @click="refresh()"
                >
                    Réessayer
                </button>
            </div>

            <template v-else-if="status === 'success' && data">
                <div
                    v-if="data.total === 0"
                    class="py-6 text-center sm:py-10"
                >
                    <div
                        v-if="filtres.statut"
                        class="rounded-2xl border border-dashed border-[#DDD7CA] bg-white px-6 py-10"
                    >
                        <h2 class="text-xl font-bold">
                            Aucun timbre ne correspond à ce statut
                        </h2>

                        <p class="mt-3 text-sm text-[#717A8B]">
                            Essayez un autre statut ou sélectionnez Tous.
                        </p>
                    </div>

                    <div
                        v-else
                        class="mx-auto max-w-xl rounded-3xl border border-[#E4DED3] bg-white px-6 py-10 shadow-sm sm:px-10"
                    >
                        <div
                            aria-hidden="true"
                            class="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF5BF] text-[#16296B]"
                        >
                            <svg
                                class="h-8 w-8"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.5"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <rect
                                    x="4"
                                    y="3"
                                    width="16"
                                    height="18"
                                    rx="2"
                                />
                                <path d="M12 8v8M8 12h8" />
                            </svg>
                        </div>

                        <h2 class="text-2xl font-extrabold">
                            Votre collection commence ici
                        </h2>

                        <p
                            class="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#717A8B]"
                        >
                            Photographiez votre timbre recto et verso,
                            puis créez sa fiche.
                        </p>

                        <NuxtLink
                            to="/collection/ajouter"
                            class="bouton-principal mt-7 inline-flex"
                        >
                            Ajouter mon premier timbre
                        </NuxtLink>

                        <div class="mt-8 border-t border-[#EEE9DF] pt-5">
                            <p class="text-sm text-[#717A8B]">
                                Pas encore de timbre ?
                            </p>

                            <a
                                href="https://www.laposte.fr/boutique/u/produits-collectionneurs"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#1A4FB0] underline-offset-4 hover:underline"
                            >
                                Découvrez la boutique La Poste
                                <span aria-hidden="true">↗</span>
                                <span class="sr-only">
                                    (nouvel onglet)
                                </span>
                            </a>
                        </div>
                    </div>
                </div>

                <div v-else>
                    <div
                        class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
                    >
                        <article
                            v-for="timbre in timbres"
                            :key="timbre.id"
                            class="relative flex flex-col rounded-2xl border border-[#E4DED3] bg-white p-5 shadow-sm"
                        >
                            <button
                                v-if="timbre.statut === 'DISPONIBLE'"
                                type="button"
                                :disabled="suppressionEnCours"
                                :aria-label="`Supprimer le timbre ${timbre.titre}`"
                                title="Supprimer ce timbre"
                                class="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#E4DED3] bg-white text-[#657084] shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                @click="demanderSuppression(timbre)"
                            >
                                <svg
                                    aria-hidden="true"
                                    class="h-4 w-4"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                >
                                    <path d="m6 6 12 12M18 6 6 18" />
                                </svg>
                            </button>

                            <div
                                class="relative flex h-64 items-center justify-center rounded-xl bg-[#FAF9F5] pt-6"
                            >
                                <span
                                    class="absolute top-3 rounded-full px-3 py-1 text-xs font-bold"
                                    :class="{
                                        'right-10':
                                            timbre.statut === 'DISPONIBLE',
                                        'right-3':
                                            timbre.statut !== 'DISPONIBLE',
                                        'bg-emerald-50 text-emerald-700':
                                            timbre.statut === 'DISPONIBLE',
                                        'bg-blue-50 text-blue-700':
                                            timbre.statut === 'EN_ATTENTE',
                                        'bg-amber-50 text-amber-700':
                                            timbre.statut === 'RESERVE',
                                        'bg-indigo-50 text-indigo-700':
                                            timbre.statut === 'EN_ECHANGE',
                                        'bg-red-50 text-red-700':
                                            timbre.statut === 'SUSPENDU',
                                    }"
                                >
                                    {{
                                        {
                                            DISPONIBLE: 'Disponible',
                                            EN_ATTENTE: 'En attente',
                                            RESERVE: 'Réservé',
                                            EN_ECHANGE: 'En échange',
                                            SUSPENDU: 'Suspendu',
                                        }[timbre.statut]
                                    }}
                                </span>

                                <template
                                    v-for="photo in timbre.photos.filter(
                                        photo => photo.face === 'RECTO'
                                    )"
                                    :key="photo.id"
                                >
                                    <img
                                        :src="`${$config.public.apiBase}${photo.chemin}`"
                                        :alt="timbre.titre"
                                        loading="lazy"
                                        class="h-48 w-36 object-contain"
                                    >
                                </template>

                                <div
                                    v-if="!timbre.photos.some(
                                        photo => photo.face === 'RECTO'
                                    )"
                                    :style="{
                                        backgroundColor:
                                            timbre.couleurImpression,
                                    }"
                                    class="flex h-48 w-36 flex-col justify-between p-4 text-white shadow-md"
                                >
                                    <p
                                        class="text-[9px] font-bold uppercase tracking-widest"
                                    >
                                        {{ timbre.pays }}
                                    </p>

                                    <div class="text-center">
                                        <p class="text-[8px] uppercase">
                                            {{ timbre.theme }}
                                        </p>

                                        <p class="mt-2 text-sm font-bold">
                                            {{ timbre.titre }}
                                        </p>
                                    </div>

                                    <div
                                        class="flex justify-between gap-2 text-[9px]"
                                    >
                                        <span>{{ timbre.valeurFaciale }}</span>
                                        <span>{{ timbre.annee }}</span>
                                    </div>
                                </div>
                            </div>

                            <h2 class="mt-5 text-lg font-extrabold">
                                {{ timbre.titre }}
                            </h2>

                            <p class="mt-2 text-xs text-[#717A8B]">
                                <span
                                    class="font-semibold uppercase text-[#1A4FB0]"
                                >
                                    {{ timbre.theme }}
                                </span>
                                · {{ timbre.annee }}
                            </p>

                            <div class="mt-4 flex items-center gap-2">
                                <span
                                    class="flex gap-1"
                                    aria-hidden="true"
                                >
                                    <span
                                        v-for="niveau in 3"
                                        :key="niveau"
                                        class="h-2 w-2 rounded-full"
                                        :class="
                                            niveau <= {
                                                COURANT: 1,
                                                RECHERCHE: 2,
                                                RARE: 3,
                                            }[timbre.rarete]
                                                ? 'bg-[#FFCD00]'
                                                : 'bg-slate-200'
                                        "
                                    />
                                </span>

                                <span class="sr-only">
                                    Rareté : {{ timbre.rarete }}.
                                </span>

                                <span class="text-sm font-bold">
                                    ≈ {{ timbre.coteEstimee }} €
                                </span>
                            </div>

                            <div class="mt-auto pt-5">
                                <NuxtLink
                                    :to="`/timbres/${timbre.id}?origine=collection`"
                                    :aria-label="`Voir le détail du timbre ${timbre.titre}`"
                                    class="bouton-secondaire flex w-full items-center justify-center"
                                >
                                    Voir le détail →
                                </NuxtLink>
                            </div>
                        </article>
                    </div>

                    <p
                        v-if="data.total > timbres.length"
                        class="mt-6 text-center text-sm text-[#717A8B]"
                    >
                        {{ timbres.length }} timbres affichés sur
                        {{ data.total }}.
                    </p>

                    <fieldset
                        v-if="totalPages > 1"
                        :disabled="suppressionEnCours"
                        class="mt-6 min-w-0"
                    >
                        <legend class="sr-only">
                            Pagination de la collection
                        </legend>

                        <UiBasePagination
                            :page="data.page"
                            :total-pages="totalPages"
                            @changement-page="changerPage"
                        />
                    </fieldset>
                </div>
            </template>
        </section>

        <dialog
            ref="dialogueSuppression"
            aria-labelledby="titre-suppression"
            aria-describedby="description-suppression"
            :aria-busy="suppressionEnCours"
            class="dialogue-suppression m-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E4DED3] bg-white p-6 text-[#16223D] shadow-xl"
            @cancel.prevent="annulerSuppression"
        >
            <h2
                id="titre-suppression"
                class="text-xl font-extrabold"
            >
                Supprimer ce timbre ?
            </h2>

            <p
                id="description-suppression"
                class="mt-3 text-sm leading-6 text-[#657084]"
            >
                Voulez-vous supprimer définitivement
                <strong class="text-[#16223D]">
                    {{ timbreASupprimer?.titre }}
                </strong>
                de votre collection ?
                Cette action est irréversible.
            </p>

            <p
                v-if="erreurSuppression"
                role="alert"
                class="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
                {{ erreurSuppression }}
            </p>

            <p
                role="status"
                aria-live="polite"
                class="mt-3 text-sm text-[#657084]"
            >
                {{
                    suppressionEnCours
                        ? 'Suppression en cours…'
                        : ''
                }}
            </p>

            <div class="mt-6 flex justify-end gap-3">
                <button
                    type="button"
                    autofocus
                    :disabled="suppressionEnCours"
                    class="bouton-secondaire"
                    @click="annulerSuppression"
                >
                    Annuler
                </button>

                <button
                    type="button"
                    :disabled="suppressionEnCours"
                    class="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-wait disabled:opacity-50"
                    @click="confirmerSuppression"
                >
                    {{
                        suppressionEnCours
                            ? 'Suppression…'
                            : 'Supprimer'
                    }}
                </button>
            </div>
        </dialog>
    </main>
</template>

<style scoped>
.bouton-principal {
    @apply rounded-xl bg-[#FFCD00] px-5 py-3 text-sm font-bold text-[#16223D] transition hover:bg-[#F4C400] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B];
}

.bouton-secondaire {
    @apply rounded-xl border border-[#DDD7CA] bg-white px-4 py-2.5 text-sm font-bold text-[#16296B] transition hover:border-[#1A4FB0] hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16296B] disabled:cursor-not-allowed disabled:opacity-50;
}

.dialogue-suppression {
    width: calc(100% - 2rem);
}

.dialogue-suppression::backdrop {
    background: rgb(22 34 61 / 45%);
}

.succes-enter-active,
.succes-leave-active {
    transition: opacity 0.2s ease, transform 0.2s ease;
}

.succes-enter-from,
.succes-leave-to {
    opacity: 0;
    transform: translateY(-8px);
}

.coche-succes {
    stroke-dasharray: 24;
    stroke-dashoffset: 0;
    animation: dessiner-coche 0.4s ease-out;
}

@keyframes dessiner-coche {
    from {
        stroke-dashoffset: 24;
    }

    to {
        stroke-dashoffset: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .succes-enter-active,
    .succes-leave-active {
        transition: none;
    }

    .coche-succes {
        animation: none;
    }
}
</style>