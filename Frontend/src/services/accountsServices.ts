import {apiBackend} from "../adapters/api";
import type {Registration, Login, AccountProfile, ProfileUpdate, PasswordCodeVerify, PasswordResetConfirm } from "../types/api.types";

export const loginUser = async (userData:Login): Promise<AccountProfile> => {
    const response = await apiBackend.post<AccountProfile,Login>("accounts/login/", userData);
    return response.data;
};

export const logoutUser = async (): Promise<void> => {
    await apiBackend.post("accounts/logout/", {});
};

export const registerUser = async (userData:Registration): Promise<AccountProfile> => {
    try {
        const response = await apiBackend.post<AccountProfile, Registration>("accounts/register/", userData);
        console.log("User registered successfully:", response.data);
        return response.data;
    } catch (error) {
        console.error("Error registering user:", error);
        throw error;
    }
};

export const editProfile = async(changes: ProfileUpdate): Promise<AccountProfile> =>{
    const formData = new FormData();
    for (const [key, value] of Object.entries(changes)) {
        if (value !== undefined) formData.append(key, value);
    }
    const response = await apiBackend.patch<AccountProfile, FormData>("accounts/me/", formData);
    console.log("Profile updated successfully");
    return response.data;
}

export const passwordResetRequest = async(email:string): Promise<void> => {
    await apiBackend.post("accounts/password-reset/request/", { email });
}

export const passwordResetVerify = async(recoverData:PasswordCodeVerify):Promise<void> => {
    await apiBackend.post("accounts/password-reset/verify/", recoverData);
}

export const passwordResetConfirm = async(data: PasswordResetConfirm):Promise<void> => {
    await apiBackend.post("accounts/password-reset/confirm/", data);
}


