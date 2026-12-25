import { getOneUserWallets } from "@/functions/wallets/get-one-wallet-by-id";
import { ProfileData } from "@/schemas/profile";
import { UserWallet } from "@/schemas/wallets";
import { showToast } from "@/utils/notifications";
import { getProfileData } from "@/utils/profile";
import { useQuery } from "@tanstack/react-query";
import React, { createContext, useContext, useMemo } from "react";




type ProfileContextType = {
    profileData: ProfileData,
    userWallet: UserWallet | null,
    refreshProfile: () => void,
    refreshWallet: () => Promise<unknown>,
}

const ProfileContext = createContext<ProfileContextType | null>(null);

export const ProfileProvider = ({ children }: { children: React.ReactNode }) => {
    const [profileData, setProfileData] = React.useState<ProfileData | null>(null)
    const [userWallet, setUserWallet] = React.useState<UserWallet | null>(null)
    const lastWalletErrorToast = React.useRef(0)

    const getProfile = async () => {
        const profile = await getProfileData();
        if (profile) {
            setProfileData(profile as ProfileData)
            return
        }
    }

    React.useEffect(() => {
        getProfile()
    }, [])


    async function fetchUserWallet(): Promise<UserWallet | null> {
        const userId = profileData?.id
        if (!userId) {
            return null
        }
        try {
            const response = await getOneUserWallets(userId)
            return response.data
        } catch (error: any) {
            const now = Date.now()
            if (now - lastWalletErrorToast.current > 30_000) {
                lastWalletErrorToast.current = now
                showToast("error", error?.message || "Failed to load user wallet")
            }
            return null
        }
    }
    const fetchUserWalletQuery = useQuery({
        queryKey: ["userWallet", profileData?.id],
        queryFn: fetchUserWallet,
        enabled: profileData?.id != null,
        refetchInterval: 1000 * 60 * 5, // Refetch every 5 minutes
        refetchOnWindowFocus: true, // Refetch when the window regains focus
        refetchOnReconnect: true, // Refetch when the device reconnects to the internet
    })
    React.useEffect(() => {
        if (fetchUserWalletQuery.data) {
            setUserWallet(fetchUserWalletQuery.data as UserWallet)
        }
    }, [fetchUserWalletQuery.data])


    const value = useMemo(
        () => ({
            profileData,
            userWallet,
            refreshProfile: getProfile,
            refreshWallet: fetchUserWalletQuery.refetch,
        }),
        [userWallet, profileData, fetchUserWalletQuery.refetch]
    );

    return React.createElement(ProfileContext.Provider, { value: value as any }, children);

}

export const useProfile = () => {
    const context = useContext(ProfileContext);
    if (!context) {
        throw new Error('useProfile must be used within a ProfileProvider');
    }
    return context;
};
