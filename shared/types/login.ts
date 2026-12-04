export default interface LoginWaysDTO {
    success: boolean;
    availableWays: {
        oidc: boolean;
        classicLogin: boolean;
        registration: boolean;
    };
}

export interface OidcDetailsDTO {
    success: boolean;
    oidcDetails: {
        vendorName: string | null;
        isEnabled: boolean;
        redirectUrl: string | null;
    };
}
