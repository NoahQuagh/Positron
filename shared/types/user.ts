export interface UserRoleDTO {
    id: number;
    label: string | null;
}

export interface UserPreferencesDTO {
    id?: number;
    notification: {
        email: boolean;
        mention: boolean;
        assignment: boolean;
        comment: boolean;
        tasksAlert: boolean;
    };
    theme: {
        id: number;
        label: string | null;
    };
    language: {
        id: number;
        code: string;
        label: string | null;
    };
    accent: {
        id: number;
        label: string | null;
        color: string;
    };
}

export default interface User {
    id: number;
    lastName: string;
    firstName: string;
    avatarFileName: string | null;
    email: string;
    role?: UserRoleDTO | UserRoleDTO[] | null;
    preferences?: UserPreferencesDTO;
}

export interface UserAuthDTO {
    user: User;
    token: string;
}
