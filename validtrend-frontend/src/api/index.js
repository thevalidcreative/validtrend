import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

export const fetchSounds = () => api.get("/trends?type=sound");
export const fetchVideos = () => api.get("/trends?type=video");
export const fetchHashtags = () => api.get("/trends?type=hashtag");
export const fetchTopics = () => api.get("/trends?type=topic");
export const submitTrend = (payload) => api.post("/trends", payload);
export const subscribe = (payload) => api.post("/subscribe", payload);

export default api;
