export default interface User {
    id: number;
    lastName: string;
    firstName: string;
    avatarFileName: string;
    email: string;
    role: {
        id: number;
        label: string;
    }[];
    preferences: {
        notification: {
            email: boolean;
            mention: boolean;
            assignment: boolean;
            comment: boolean;
            tasksAlert: boolean;
        },
        theme: {
            id: number;
            label: string;
        },
        language: {
            id: number;
            code: string;
            label: string;
        },
        accent: {
            id: number;
            label: string;
            color: string;
        }
    }
}
export interface UserAuthDTO {
    user: User;
    token: string;
}
