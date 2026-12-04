import type {
    EtatTimbre,
    RareteTimbre,
    StatutTimbre,
    Timbre,
    TimbreCollection
} from '~/types/timbre'

interface ReponseTimbres {
    page: number
    taille: number
    total: number
    items: Timbre[]
}

interface ParametresTimbres {
    page?: number
    taille?: number
    titre?: string
    theme?: string
    rarete?: RareteTimbre
    statut?: StatutTimbre
    ville?: string
}


interface ReponseMesTimbres {
    page: number
    taille: number
    total: number
    items: TimbreCollection[]
}
interface ParametresMesTimbres {
    page?: number
    taille?: number
    statut?: StatutTimbre
}
interface DonneesModificationTimbre {
    titre?: string
    theme?: string
    pays?: string
    annee?: number
    valeurFaciale?: string
    coteEstimee?: number
    couleurImpression?: string
    rarete?: RareteTimbre
    etat?: EtatTimbre
    referenceCatalogue?: string | null

}
interface ReponseModificationTimbre {
    code: number
    message: string
    details: Omit<Timbre, 'proprietaire' | 'photos'> | null
}
interface ReponseSuppressionTimbre {
    code: number
    message: string
    details: null
}
//GET /api/timbres

export function useTimbres(
    parametres: ParametresTimbres = {}
) {
    const config = useRuntimeConfig()

    const baseURL = config.public.apiBase
    const headers = useRequestHeaders(['cookie'])
    const {
        data,
        status,
        error,
        refresh
    } = useFetch<ReponseTimbres>(
        `${baseURL}/api/timbres`,
        {
            headers,
            query: parametres,
            credentials: 'include'
        }
    )

    return {
        data,
        status,
        error,
        refresh
    }
}

//GET /api/timbres/:id

export function useTimbre(id: string) {
    const config = useRuntimeConfig()
    const baseURL = config.public.apiBase
    const headers = useRequestHeaders(['cookie'])

    return useFetch<Timbre>(
        `${baseURL}/api/timbres/${id}`,
        {
            headers,
            credentials: 'include',
        }
    )
}
//GET /api/moi/timbres

export function useMesTimbres(
    parametres: ParametresMesTimbres = {}
) {
    const config = useRuntimeConfig()

    const baseURL = config.public.apiBase
    const headers = useRequestHeaders(['cookie'])

    const {
        data,
        status,
        error,
        refresh
    } = useFetch<ReponseMesTimbres>(
        `${baseURL}/api/moi/timbres`,
        {
            headers,
            query: parametres,
            credentials: 'include',
            key: 'mes-timbres'
        }
    )

    return {
        data,
        status,
        error,
        refresh
    }
}


// POST /api/timbres
export function useCreerTimbre() {
    const config = useRuntimeConfig()
    const baseURL = config.public.apiBase

    async function creerTimbre(donnees: FormData) {
        const reponse = await $fetch(
            `${baseURL}/api/timbres`,
            {
                method: 'POST',
                body: donnees,
                credentials: 'include',
            }
        )

        return reponse
    }

    return {
        creerTimbre,
    }
}



// PATCH /api/timbres/:id
export function useModifierTimbre() {
    const config = useRuntimeConfig()
    const baseURL = config.public.apiBase

    async function modifierTimbre(
        id: string,
        donnees: DonneesModificationTimbre
    ) {
        const reponse = await $fetch<ReponseModificationTimbre>(
            `${baseURL}/api/timbres/${id}`,
            {
                method: 'PATCH',
                body: donnees,
                credentials: 'include',
            }
        )

        return reponse
    }

    return {
        modifierTimbre,
    }
}
// DELETE /api/timbres/:id
export function useSupprimerTimbre() {
    const config = useRuntimeConfig()
    const baseURL = config.public.apiBase

    async function supprimerTimbre(id: string) {
        const reponse = await $fetch<ReponseSuppressionTimbre>(
            `${baseURL}/api/timbres/${id}`,
            {
                method: 'DELETE',
                credentials: 'include',
            }
        )

        return reponse
    }

    return {
        supprimerTimbre,
    }
}