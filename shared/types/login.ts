export default interface LoginWaysDTO {
    success: boolean;
    availableWays: {
        oidc: boolean;
        classicLogin: boolean;
        registration: boolean;
    }
}