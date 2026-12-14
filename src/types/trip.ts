
export type StopType = "transit" | "stay" | "place" | "food";// | "activity" | "other"
export type TripStatus = | "planning" | "ongoing" | "completed";

export type TripMeta = {
    title: string;
    destination: string;
    dateFrom: string;
    dateTo: string;
    travelers: number;
    rating: number | null;
    status: TripStatus;
};

export const initialTripMeta: TripMeta = {
    title: "",
    destination: "",
    dateFrom: "",
    dateTo: "",
    travelers: 1,
    rating: null,
    status: "planning",
};

export type TripStop = {
    id: number;
    day: number;
    type: StopType;
    subtype: string;
    time: string;
    name: string;
    address: string;
    toMap: string;
    details: string;
    link: string;
    budget: string;
    duration: string;
    travelNext: string;
    notes: string;
    /**
     * Alternatives: stops on the same day with the same non-zero group are
     * "choose one" options. 0 = an ordinary stop.
     */
    group: number;
    /** The option picked in its group. At most one per group; none = undecided. */
    chosen: boolean;
};

export const initialTripStop: TripStop = {
    id: 0,
    day: 0,
    type: "place",
    subtype: "Activities",
    time: "",
    name: "New stop",
    address: "",
    toMap: "",
    details: "",
    link: "",
    budget: "",
    duration: "",
    travelNext: "", 
    notes: "",
    group: 0,
    chosen: false,
};

export type CheckItem = { 
    id: number; text: 
    string; checked: 
    boolean; category: string; 
};

export type Note = { 
    id: number; 
    title: string; 
    body: string; 
    pin: boolean
}

export type Trip = {
    id: number;
    meta: TripMeta;
    stops: TripStop[];
    checklist: CheckItem[];
    notes: Note[];
};


export type TripFilter = "All" | "Planning" | "Ongoing" | "Completed";
export type TripSort = "Date" | "Name" | "Budget" | "Duration";
export type TripTab = "plan" | "checklist" | "notes" | "advice"; 
export type StopId = number;
export type MoveDir = -1 | 1;
