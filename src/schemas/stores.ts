import { GpsLocation } from "@/schemas/shared";
import { FileMetadata } from "@/schemas/filemetadata";

export type WorkingHours = {
    [day: string]: {
        open: string; // e.g., "08:00am"
        closes: string; // e.g., "8:00pm"
    };
}

export type Store = {
    id: string;
    userId: string;
    name: string;
    address: string;
    gpsLocation: GpsLocation;
    createdAt: string;
    updatedAt: string;
    isDeleted: boolean;
    ratingCount: number;
    averageRating: number;
    isOpen: boolean;
    isOpenOverride?: boolean | null;
    coverPhoto?: FileMetadata | null;
    workingHours: WorkingHours[];
    isAvailableOnHolidays: boolean;
    searchMatchType: "both" | "item" | "store";
}