import axios from "axios";

const httpBackend = axios.create({
    baseURL: "/api/v1",
    headers: {
        'Accept': 'application/json'
    },
    xsrfCookieName: 'csrftoken',
    xsrfHeaderName: 'X-CSRFToken'
})

const apiBackend = {

    get: <T>(endpoint: string, params?: object) => httpBackend.get<T>(endpoint, { params }),

    patch: <T, B = unknown>(endpoint:string, body: B) => httpBackend.patch<T>(endpoint, body),

    post: <T , B = unknown>(endpoint: string, body: B) => httpBackend.post<T>(endpoint, body),

    put: <T, B = unknown>(endpoint:string, body: B) => httpBackend.put<T>(endpoint, body),

    delete: (endpoint:string) => httpBackend.delete(endpoint),

    // Archivos (PDF...): la respuesta llega como Blob y no como JSON
    download: (endpoint: string) => httpBackend.get<Blob>(endpoint, { responseType: 'blob' }),
}

export { apiBackend }