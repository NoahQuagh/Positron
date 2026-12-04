import React, { useState, useEffect } from "react";
import { Blobatar } from "@blobatar/react";
import { useGaze } from "@blobatar/react/gaze";
import {sleepy, mad, idle, surprised, happy, thinking, wink, smug, sick, scared} from "blobatar/expression";
import { useNavigate } from "react-router-dom";
import "blobatar/motion.css";
import "blobatar/gaze.css";
import { useAuth } from "../context/AuthContext";
import '../../../shared/style/login.css';
import '../../../shared/style/project/tools/logo.css';
import { ShaderBackground } from "../components/motion/shader-background";
import {useTranslation} from "../context/LanguageContext.jsx";
import {apiFetch} from "@/api/client.js";


export function LoginPage() {
    //state
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const { t } = useTranslation();

    const [currentExpression, setCurrentExpression] = useState(idle);
    const navigate = useNavigate();
    const { login } = useAuth();
    const expressions = [idle,thinking];

    const { ref } = useGaze({
        travel: 5,
        lookAt: showPassword ? { x: 0, y: -100 } : "pointer",
    });

    //comportements
    const triggerErrorExpression = () => {
        setCurrentExpression(mad);
        setTimeout(() => {
            setCurrentExpression(idle);
        }, 1000);
    };

    const randomExpression = () => {
        if (currentExpression !== sleepy) {
            const randomIndex = Math.floor(Math.random() * expressions.length);
            const nextExpression = expressions[randomIndex];

            setCurrentExpression(nextExpression);
        }
    };

    useEffect(() => {
        const expressions = [idle, thinking];
        const interval = setInterval(() => {
            setCurrentExpression((prev) => {
                if (prev === sleepy) return prev;
                const randomIndex = Math.floor(Math.random() * expressions.length);
                return expressions[randomIndex];
            });
        }, 10000);

        return () => clearInterval(interval);
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const res = await apiFetch("/login", {
                method: "POST",
                body: JSON.stringify({
                    email,
                    password,
                }),
            });

            const token = res.data?.token ?? res.data?.access_token ?? res.token;
            const userData = res.data?.user ?? res.user ?? res.data;

            if (res.success && token) {
                login(userData, token);
                navigate("/dashboard", { replace: true });
            } else {
                setError(res.message || "Token manquant dans la réponse du serveur.");
                triggerErrorExpression();
            }
        } catch (err) {
            setError(err.message || "Identifiants incorrects ou erreur serveur.");
            triggerErrorExpression();
        } finally {
            setLoading(false);
        }
    };

    const activeExpression = showPassword ? sleepy : currentExpression;

    //render
    /*<div className="shader-container">
                    <ShaderBackground
                        variant="mesh-gradient"
                        colors={["#098360", "#226db8", "#6a02a6", "#001a2c"]}
                        distortion={0.6}
                        swirl={0.5}
                        speed={0.3}
                        className="shader-canvas"
                    />
                </div>*/
    return (
        <div id={"loginMain"}>
            <div className="back-button">
                <button onClick={() => window.history.back()}>
                    <i className="ti ti-arrow-left"></i> Retour
                </button>
            </div>

            <main className="auth-page">

                <aside className="auth-side">
                    <div className="auth-side-inner">

                        <div className="logo-complete">
                            <div className="line">
                                <div className="demo-item">
                                    <div className="tog-spinner large">
                                        <div className="tog-bg"></div>
                                        <div className="tog-elements">
                                            <div className="tog-top">
                                                <div className="tog-bar-long"></div>
                                                <div className="tog-bar-short"></div>
                                            </div>
                                            <div className="tog-bottom">
                                                <div className="tog-block"></div>
                                                <div className="tog-block"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="auth-side-copy">
                                    <h2>Together</h2>
                                    <p className="signature">{t('slogan1')}</p>
                                </div>
                            </div>
                        </div>

                        <ul className="auth-side-features">
                            <li>
                                <span className="feat-dot feat-dot--blue"></span>
                                {t('features1')}
                            </li>
                            <li>
                                <span className="feat-dot feat-dot--green"></span>
                                {t('features2')}
                            </li>
                            <li>
                                <span className="feat-dot feat-dot--yellow"></span>
                                {t('features3')}
                            </li>
                        </ul>

                        <div className="auth-side-badge">{t('version')}</div>
                    </div>
                </aside>

                <section className="auth-panel">
                    <div className="auth-stage" id="authStage" data-active="login">
                        <div className="auth-form-wrap" id="fLogin" data-form="login">



                            <div className="auth-form-head">
                                <div
                                    ref={ref}
                                    style={{ width: 140, height: 140, margin: "0 auto 20px auto" }}
                                >
                                    <Blobatar
                                        name="together-user"
                                        traits={{
                                            tone: 0.71,
                                            hue: 0.645,
                                        }}
                                        expression={activeExpression}
                                        animate="always"
                                        size={150}
                                    />
                                </div>
                                <div className="titleForm">
                                    <p className="auth-eyebrow">Connexion</p>
                                    <h1>Bon retour parmi nous</h1>
                                </div>
                            </div>

                            <form className="auth-form" onSubmit={handleSubmit}>
                                <div className="auth-field">
                                    <label htmlFor="login-email">E-mail</label>
                                    <div className="auth-input-wrap">
                                        <i className="ti ti-mail" aria-hidden="true"></i>
                                        <input
                                            type="email"
                                            id="login-email"
                                            name="email"
                                            placeholder="together@example.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            autoComplete="email"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="auth-field">
                                    <div className="auth-field-head">
                                        <label htmlFor="login-mdp">Mot de passe</label>
                                        <a href="reset.php" className="auth-link-xs">
                                            Oublié ?
                                        </a>
                                    </div>
                                    <div className="auth-input-wrap">
                                        <i className="ti ti-lock" aria-hidden="true"></i>
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            id="login-mdp"
                                            name="mot_de_passe"
                                            placeholder="••••••••"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            autoComplete="current-password"
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="auth-eye"
                                            onClick={() => setShowPassword(!showPassword)}
                                            aria-label="Afficher le mot de passe"
                                        >
                                            <i className={showPassword ? "ti ti-eye-off" : "ti ti-eye"}></i>
                                        </button>
                                    </div>
                                </div>

                                <label className="auth-checkbox">
                                    <input type="checkbox" name="souvenir" />
                                    <span className="check-box"></span>
                                    Se souvenir de moi
                                </label>

                                <button type="submit" className="auth-btn-submit" disabled={loading}>
                                    <span>{loading ? "Connexion..." : "Se connecter"}</span>
                                    <i className="ti ti-arrow-right" aria-hidden="true"></i>
                                </button>

                                {error && (
                                    <div className="auth-alert auth-alert--error">
                                        <i className="ti ti-alert-circle" aria-hidden="true"></i>
                                        {error}
                                    </div>
                                )}
                            </form>

                            <div className="auth-switch-row">
                                <span>Pas encore de compte ?</span>
                                <button
                                    className="auth-switch-btn"
                                    onClick={() => (window.location.href = "signIn.php")}
                                >
                                    Créer un compte
                                    <i className="ti ti-chevron-right" aria-hidden="true"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}