import React, { useMemo, useState } from "react";
import { Card, Tabs, Form, Input, Button, Divider, message } from "antd";
import { useNavigate } from "react-router-dom";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

function GoogleMark() {
    return (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path
                fill="#EA4335"
                d="M24 9.5c3.1 0 5.8 1.1 8 3l5.5-5.5C33.8 3.6 29.2 1.8 24 1.8 14.9 1.8 7 7 3.2 14.7l6.6 5.1C11.6 13.9 17.3 9.5 24 9.5z"
            />
            <path
                fill="#4285F4"
                d="M46.1 24.6c0-1.6-.1-2.7-.4-3.9H24v7.3h12.6c-.8 4.1-3.7 7.6-8 9.4l6.1 4.7c7.2-4.2 11.4-10.4 11.4-17.5z"
            />
            <path
                fill="#FBBC05"
                d="M9.8 28.2c-1-2.9-1-6 0-8.9l-6.6-5.1c-2.9 5.8-2.9 13.3 0 19.1l6.6-5.1z"
            />
            <path
                fill="#34A853"
                d="M24 46.2c5.2 0 9.6-1.7 12.8-4.6l-6.1-4.7c-1.7 1.1-4 1.9-6.7 1.9-6.7 0-12.4-4.4-14.2-10.4l-6.6 5.1C7 41 14.9 46.2 24 46.2z"
            />
        </svg>
    );
}

function LinkedInMark() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
                fill="#0A66C2"
                d="M22.23 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.46c.98 0 1.77-.77 1.77-1.72V1.72C24 .77 23.21 0 22.23 0z"
            />
            <path
                fill="#fff"
                d="M3.56 9h3.68v12H3.56V9zm1.84-5.2a2.13 2.13 0 110 4.26 2.13 2.13 0 010-4.26zM9.5 9h3.53v1.64h.05c.49-.93 1.69-1.91 3.48-1.91 3.72 0 4.41 2.45 4.41 5.64V21h-3.68v-5.57c0-1.33-.02-3.05-1.86-3.05-1.86 0-2.15 1.45-2.15 2.95V21H9.5V9z"
            />
        </svg>
    );
}

export default function LoginRegister() {
    const [activeKey, setActiveKey] = useState("login");
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();
    const { login } = useAuth();

    const [loginForm] = Form.useForm();
    const [registerForm] = Form.useForm();

    const tabs = useMemo(
        () => [
            { key: "login", label: "Đăng nhập" },
            { key: "register", label: "Đăng ký" },
        ],
        []
    );

    const onLogin = async (values) => {
        setLoading(true);
        try {
            const username = values.email.trim().toLowerCase();
            const password = values.password;

            await login(username, password);

            message.success("Đăng nhập thành công");
            navigate("/dashboard", { replace: true });
        } catch (e) {
            const msg =
                e?.response?.data?.message ||
                (e?.response?.status === 401 ? "Sai tài khoản/mật khẩu" : "Backend lỗi hoặc chưa chạy");
            message.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const onRegister = async (values) => {
        setLoading(true);
        try {
            const payload = {
                fullName: values.fullName.trim(),
                email: values.email.trim().toLowerCase(),
                password: values.password,
            };

            const res = await http.post("/api/auth/register", payload);

            if (res?.data?.ok === false) {
                message.error(res.data.message || "Đăng ký thất bại");
                return;
            }

            message.success("Đăng ký thành công. Vui lòng đăng nhập.");
            setActiveKey("login");
            loginForm.setFieldsValue({ email: payload.email });
        } catch (e) {
            const msg =
                e?.response?.data?.message ||
                (e?.response?.status === 409 ? "Email đã tồn tại" : "Backend lỗi hoặc chưa chạy");
            message.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={styles.page}>
            <div style={styles.bgGlow1} />
            <div style={styles.bgGlow2} />

            <Card style={styles.card} styles={{ body: { padding: 28 } }}>

                <div style={styles.headerBlock}>
                    <div style={styles.title}>Welcome back</div>
                    <div style={styles.subTitle}>Đăng nhập hoặc tạo tài khoản để tiếp tục</div>
                </div>

                <Tabs activeKey={activeKey} onChange={setActiveKey} items={tabs} centered />

                {activeKey === "login" ? (
                    <>
                        <Form form={loginForm} layout="vertical" onFinish={onLogin}>
                            <Form.Item
                                label="Email nhân viên"
                                name="email"
                                rules={[
                                    { required: true, message: "Vui lòng nhập email" },
                                    { type: "email", message: "Email không hợp lệ" },
                                ]}
                            >
                                <Input
                                    placeholder="name@company.com"
                                    autoComplete="username"
                                    size="large"
                                    style={styles.input}
                                />
                            </Form.Item>

                            <Form.Item
                                label="Mật khẩu"
                                name="password"
                                rules={[{ required: true, message: "Vui lòng nhập mật khẩu" }]}
                            >
                                <Input.Password
                                    placeholder="••••••••"
                                    autoComplete="current-password"
                                    size="large"
                                    style={styles.input}
                                />
                            </Form.Item>

                            <div style={styles.forgotRow}>
                                <button
                                    type="button"
                                    style={styles.linkBtn}
                                    onClick={() => message.info("TODO: Quên mật khẩu")}
                                >
                                    Quên mật khẩu?
                                </button>
                            </div>

                            <Button type="primary" htmlType="submit" loading={loading} block style={styles.primaryBtn}>
                                Đăng nhập
                            </Button>
                        </Form>

                        <Divider plain style={{ margin: "18px 0" }}>
                            OR
                        </Divider>

                        <Button block style={styles.socialBtn} onClick={() => message.info("TODO: Google login")}>
                            <span style={styles.socialIcon}>
                                <GoogleMark />
                            </span>
                            Đăng nhập bằng Google
                        </Button>

                        <Button
                            block
                            style={{ ...styles.socialBtn, marginTop: 12 }}
                            onClick={() => message.info("TODO: LinkedIn login")}
                        >
                            <span style={styles.socialIcon}>
                                <LinkedInMark />
                            </span>
                            LinkedIn
                        </Button>
                    </>
                ) : (
                    <Form form={registerForm} layout="vertical" onFinish={onRegister}>
                        <Form.Item
                            label="Họ và tên"
                            name="fullName"
                            rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
                        >
                            <Input placeholder="Nguyễn Văn A" autoComplete="name" size="large" style={styles.input} />
                        </Form.Item>

                        <Form.Item
                            label="Email nhân viên"
                            name="email"
                            rules={[
                                { required: true, message: "Vui lòng nhập email" },
                                { type: "email", message: "Email không hợp lệ" },
                            ]}
                        >
                            <Input placeholder="name@company.com" autoComplete="email" size="large" style={styles.input} />
                        </Form.Item>

                        <Form.Item
                            label="Mật khẩu"
                            name="password"
                            rules={[
                                { required: true, message: "Vui lòng nhập mật khẩu" },
                                { min: 6, message: "Ít nhất 6 ký tự" },
                            ]}
                        >
                            <Input.Password
                                placeholder="••••••••"
                                autoComplete="new-password"
                                size="large"
                                style={styles.input}
                            />
                        </Form.Item>

                        <Form.Item
                            label="Nhập lại mật khẩu"
                            name="confirm"
                            dependencies={["password"]}
                            rules={[
                                { required: true, message: "Vui lòng nhập lại mật khẩu" },
                                ({ getFieldValue }) => ({
                                    validator(_, value) {
                                        if (!value || getFieldValue("password") === value) return Promise.resolve();
                                        return Promise.reject(new Error("Mật khẩu không khớp"));
                                    },
                                }),
                            ]}
                        >
                            <Input.Password
                                placeholder="••••••••"
                                autoComplete="new-password"
                                size="large"
                                style={styles.input}
                            />
                        </Form.Item>

                        <Button type="primary" htmlType="submit" loading={loading} block style={styles.primaryBtn}>
                            Đăng ký
                        </Button>

                        <div style={styles.noteText}>
                            Bằng việc đăng ký, bạn đồng ý với điều khoản sử dụng nội bộ.
                        </div>
                    </Form>
                )}
            </Card>
        </div>
    );
}

const styles = {
    page: {
        minHeight: "100vh",
        background: "linear-gradient(180deg, #f8fbff 0%, #eef4ff 100%)",
        display: "grid",
        placeItems: "center",
        padding: 20,
        position: "relative",
        overflow: "hidden",
    },
    bgGlow1: {
        position: "absolute",
        width: 360,
        height: 360,
        borderRadius: "50%",
        background: "rgba(59,130,246,0.10)",
        filter: "blur(40px)",
        top: -80,
        left: -80,
    },
    bgGlow2: {
        position: "absolute",
        width: 320,
        height: 320,
        borderRadius: "50%",
        background: "rgba(34,197,94,0.10)",
        filter: "blur(40px)",
        bottom: -80,
        right: -80,
    },
    card: {
        width: "100%",
        maxWidth: 460,
        borderRadius: 24,
        border: "1px solid rgba(255,255,255,0.7)",
        boxShadow: "0 20px 60px rgba(15,23,42,0.10)",
        backdropFilter: "blur(10px)",
        background: "rgba(255,255,255,0.92)",
        position: "relative",
        zIndex: 1,
    },
    brandWrap: {
        display: "flex",
        alignItems: "center",
        gap: 12,
        marginBottom: 18,
    },
    logoDot: {
        width: 42,
        height: 42,
        borderRadius: 14,
        background: "linear-gradient(135deg, #6366f1 0%, #22c55e 100%)",
        flexShrink: 0,
    },
    brandTitle: {
        fontSize: 18,
        fontWeight: 800,
        color: "#0f172a",
        lineHeight: 1.2,
    },
    brandSub: {
        fontSize: 12,
        color: "#64748b",
        marginTop: 2,
    },
    headerBlock: {
        marginBottom: 10,
    },
    title: {
        fontSize: 28,
        fontWeight: 800,
        color: "#0f172a",
        lineHeight: 1.2,
    },
    subTitle: {
        marginTop: 6,
        fontSize: 14,
        color: "#64748b",
    },
    input: {
        borderRadius: 12,
    },
    forgotRow: {
        display: "flex",
        justifyContent: "flex-end",
        marginTop: -6,
        marginBottom: 12,
    },
    linkBtn: {
        border: "none",
        background: "transparent",
        padding: 0,
        cursor: "pointer",
        color: "#1677ff",
        fontSize: 13,
    },
    primaryBtn: {
        height: 44,
        borderRadius: 12,
        fontWeight: 700,
    },
    socialBtn: {
        height: 44,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        borderRadius: 12,
        fontWeight: 600,
    },
    socialIcon: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
    },
    noteText: {
        marginTop: 12,
        fontSize: 12,
        color: "#667085",
    },
};