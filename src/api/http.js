import axios from "axios";

const STORAGE_KEY = "basicAuth"; // bạn đang dùng key này

export function setBasicToken(token) {
    // token là chuỗi base64: btoa("user:pass"), hoặc null để logout
    if (!token) {
        localStorage.removeItem(STORAGE_KEY);
        return;
    }
    localStorage.setItem(STORAGE_KEY, `Basic ${token}`);
}

const http = axios.create({
    baseURL: "http://localhost:8081",
});

http.interceptors.request.use((config) => {
    const basic = localStorage.getItem(STORAGE_KEY); // "Basic xxx"
    if (basic) {
        config.headers = config.headers || {};
        config.headers.Authorization = basic;
    }
    config.headers = config.headers || {};
    config.headers["X-Requested-With"] = "XMLHttpRequest";
    return config;
});

export default http;