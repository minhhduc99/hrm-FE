import React, { useEffect, useMemo, useState } from "react";
import { Layout, Menu, Avatar, Dropdown, Modal, Descriptions, Tabs, Skeleton, message, Tag } from "antd";
import { Link, useLocation, useNavigate } from "react-router-dom";
import http from "../api/http";
import {
    DashboardOutlined,
    TeamOutlined,
    ApartmentOutlined,
    IdcardOutlined,
    BarChartOutlined,
    CalendarOutlined,
    ClockCircleOutlined,
    FieldTimeOutlined,
    DollarOutlined,
    GiftOutlined,
} from "@ant-design/icons";
import { useAuth } from "../auth/AuthContext";

const { Header, Sider, Content } = Layout;

export default function AppLayout({ children }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const [openProfile, setOpenProfile] = useState(false);
    const [profileLoading, setProfileLoading] = useState(false);
    const [profile, setProfile] = useState(null);

    const rawRole = user?.role || "USER";
    const role = rawRole.replace("ROLE_", "").toUpperCase();
    const loadMyProfile = async () => {
        if (isAdmin) {
            setProfile({
                simpleAdmin: true,
                username: user?.username || "-",
                role,
                employeeId: user?.employeeId ?? null,
            });
            return;
        }

        setProfileLoading(true);
        try {
            const res = await http.get("/api/org/employees/me");
            setProfile(res.data || null);
        } catch (e) {
            setProfile(null);
            message.error(e?.response?.data?.message || "Load profile failed");
        } finally {
            setProfileLoading(false);
        }
    };

    const isAdmin = role === "ADMIN";
    const isHR = role === "HR";
    const isManager = role === "MANAGER";
    const isEmployeeLike = ["EMPLOYEE", "MANAGER", "HR"].includes(role);

    // quyền hiển thị menu (bạn có thể điều chỉnh theo ý)
    const canSeeOrg = isAdmin || isHR; // nếu muốn Manager xem org thì: || isManager
    const canSeeReports = isAdmin || isHR;
    const canSeeTimeLeave = true; // ai cũng thấy menu, nhưng page đã tự ẩn chức năng theo role

    const menuItems = useMemo(() => {
        const items = [
            {
                key: "/dashboard",
                icon: <DashboardOutlined />,
                label: <Link to="/dashboard">Dashboard</Link>,
            },
        ];

        if (canSeeOrg) {
            items.push({
                key: "org",
                icon: <ApartmentOutlined />,
                label: "Organization",
                children: [
                    {
                        key: "/org/employees",
                        icon: <TeamOutlined />,
                        label: <Link to="/org/employees">Employees</Link>,
                    },
                    {
                        key: "/org/departments",
                        icon: <ApartmentOutlined />,
                        label: <Link to="/org/departments">Departments</Link>,
                    },
                    {
                        key: "/org/job-titles",
                        icon: <IdcardOutlined />,
                        label: <Link to="/org/job-titles">Job Titles</Link>,
                    },
                ],
            });
        }

        if (canSeeReports) {
            items.push({
                key: "reports",
                icon: <BarChartOutlined />,
                label: "Reports",
                children: [
                    {
                        key: "/reports/headcount",
                        icon: <BarChartOutlined />,
                        label: <Link to="/reports/headcount">Headcount</Link>,
                    },
                    {
                        key: "/reports/attendance",
                        icon: <BarChartOutlined />,
                        label: <Link to="/reports/attendance">Attendance Report</Link>,
                    },
                ],
            });
        }

        if (canSeeTimeLeave) {
            items.push({
                key: "time",
                icon: <FieldTimeOutlined />,
                label: "Time & Leave",
                children: [
                    {
                        key: "/time/leave",
                        icon: <CalendarOutlined />,
                        label: <Link to="/time/leave">Leave</Link>,
                    },
                    {
                        key: "/time/attendance",
                        icon: <ClockCircleOutlined />,
                        label: <Link to="/time/attendance">Attendance</Link>,
                    },
                    {
                        key: "/time/overtime",
                        icon: <FieldTimeOutlined />,
                        label: <Link to="/time/overtime">Overtime</Link>,
                    },
                ],
            });
        }

        // ✅ Payroll & Benefits (ai cũng thấy)
        items.push({
            key: "pay",
            icon: <DollarOutlined />,
            label: "Payroll & Benefits",
            children: [
                {
                    key: "/payroll",
                    icon: <DollarOutlined />,
                    label: <Link to="/payroll">Payroll</Link>,
                },
                {
                    key: "/benefits",
                    icon: <GiftOutlined />,
                    label: <Link to="/benefits">Benefits</Link>,
                },
            ],
        });

        return items;
    }, [canSeeOrg, canSeeReports, canSeeTimeLeave]);

    const selectedKeys = [location.pathname];

    const openKeys = location.pathname.startsWith("/org/")
        ? ["org"]
        : location.pathname.startsWith("/reports/")
            ? ["reports"]
            : location.pathname.startsWith("/time/")
                ? ["time"]
                : location.pathname.startsWith("/payroll") || location.pathname.startsWith("/benefits")
                    ? ["pay"]
                    : [];

    const avatarText = (user?.username || "U").trim().slice(0, 1).toUpperCase();

    const dropdownItems = [
        {
            key: "profile",
            label: "Thông tin cá nhân",
            onClick: async () => {
                setOpenProfile(true);
                await loadMyProfile();
            },
        },
        {
            key: "logout",
            label: "Logout",
            onClick: () => {
                logout();
                navigate("/login", { replace: true });
            },
        },
    ];

    return (
        <Layout style={styles.page}>
            <Sider width={260} theme="light" style={styles.sider}>
                <div style={styles.brand}>
                    <div style={styles.logoDot} />
                    <div>
                        <div style={styles.brandTitle}>HRM</div>
                    </div>
                </div>

                <div style={styles.siderBody}>
                    <Menu
                        mode="inline"
                        items={menuItems}
                        selectedKeys={selectedKeys}
                        defaultOpenKeys={openKeys}
                        style={styles.menu}
                    />
                </div>

                <div style={styles.siderFooter}>
                    <div style={styles.userCard}>
                        <Avatar style={styles.avatar}>{avatarText}</Avatar>
                        <div style={{ minWidth: 0 }}>
                            <div style={styles.userName}>{user?.username || "user"}</div>
                            <div style={styles.userRole}>{role}</div>
                        </div>
                        <Dropdown menu={{ items: dropdownItems }} trigger={["click"]} placement="topRight">
                            <div style={styles.pill}>⋯</div>
                        </Dropdown>
                    </div>
                </div>
            </Sider>

            <Layout style={{ background: "transparent" }}>
                <Header style={styles.header}>
                    <div style={styles.headerTitle}>Human Resource Management</div>
                </Header>

                <Content style={styles.content}>
                    <div style={styles.glass}>{children}</div>
                </Content>
            </Layout>

            <Modal
                title="Thông tin cá nhân"
                open={openProfile}
                onCancel={() => setOpenProfile(false)}
                onOk={() => setOpenProfile(false)}
                okText="Đóng"
                width={860}
                cancelButtonProps={{ style: { display: "none" } }}
            >
                {profileLoading ? (
                    <Skeleton active paragraph={{ rows: 10 }} />
                ) : !profile ? (
                    <div style={{ color: "#667085" }}>Không có dữ liệu hồ sơ.</div>
                ) : profile?.simpleAdmin ? (
                    <Descriptions column={1} size="small" bordered>
                        <Descriptions.Item label="Username">{profile?.username || "-"}</Descriptions.Item>
                        <Descriptions.Item label="Role">
                            <Tag color="red">{profile?.role || "ADMIN"}</Tag>
                        </Descriptions.Item>
                        <Descriptions.Item label="Employee ID">{profile?.employeeId ?? "-"}</Descriptions.Item>
                    </Descriptions>
                ) : (
                    <Tabs
                        items={[
                            {
                                key: "basic",
                                label: "Cá nhân",
                                children: (
                                    <Descriptions column={2} size="small" bordered>
                                        <Descriptions.Item label="Username">{user?.username || "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Role">
                                            <Tag color={isAdmin ? "red" : isHR ? "blue" : isManager ? "gold" : "green"}>
                                                {role}
                                            </Tag>
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Employee ID">{profile?.id ?? "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Employee Code">{profile?.employeeCode || "-"}</Descriptions.Item>

                                        <Descriptions.Item label="Full Name">{profile?.fullName || "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Email">{profile?.email || "-"}</Descriptions.Item>

                                        <Descriptions.Item label="Status">{profile?.status || "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Join Date">{profile?.joinDate || "-"}</Descriptions.Item>

                                        <Descriptions.Item label="Date of Birth">{profile?.dob || "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Gender">{profile?.gender || "-"}</Descriptions.Item>

                                        <Descriptions.Item label="National ID">{profile?.nationalId || "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Marital Status">{profile?.maritalStatus || "-"}</Descriptions.Item>

                                        <Descriptions.Item label="Address" span={2}>{profile?.address || "-"}</Descriptions.Item>

                                        <Descriptions.Item label="Emergency Contact Name">
                                            {profile?.emergencyContactName || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Emergency Contact Phone">
                                            {profile?.emergencyContactPhone || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Bank Name">{profile?.bankName || "-"}</Descriptions.Item>
                                        <Descriptions.Item label="Bank Account">{profile?.bankAccount || "-"}</Descriptions.Item>
                                    </Descriptions>
                                ),
                            },
                            {
                                key: "job",
                                label: "Công việc",
                                children: (
                                    <Descriptions column={2} size="small" bordered>
                                        <Descriptions.Item label="Department">
                                            {profile?.department?.name || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Job Title">
                                            {profile?.jobTitle?.name || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Manager">
                                            {profile?.manager?.name || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Manager Code">
                                            {profile?.manager?.code || "-"}
                                        </Descriptions.Item>
                                    </Descriptions>
                                ),
                            },
                            {
                                key: "contract",
                                label: "Hợp đồng",
                                children: (
                                    <Descriptions column={2} size="small" bordered>
                                        <Descriptions.Item label="Employment Type">
                                            {profile?.employmentType || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Labor Status">
                                            {profile?.laborStatus || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Contract No">
                                            {profile?.contractNo || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Contract Type">
                                            {profile?.contractType || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Contract Signed Date">
                                            {profile?.contractSignedDate || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Contract Start Date">
                                            {profile?.contractStartDate || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Contract End Date">
                                            {profile?.contractEndDate || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Official Date">
                                            {profile?.officialDate || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Work Location">
                                            {profile?.workLocation || "-"}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Tax Code">
                                            {profile?.taxCode || "-"}
                                        </Descriptions.Item>

                                        <Descriptions.Item label="Social Insurance No" span={2}>
                                            {profile?.socialInsuranceNo || "-"}
                                        </Descriptions.Item>
                                    </Descriptions>
                                ),
                            },
                        ]}
                    />
                )}
            </Modal>
        </Layout>
    );
}

const styles = {
    page: {
        minHeight: "100vh",
        background: "#f6f7fb",
    },
    sider: {
        background: "#fff",
        borderRight: "1px solid rgba(15,23,42,0.06)",
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        position: "relative",
    },
    siderBody: {
        flex: 1,
        overflow: "auto",
        paddingBottom: 8,
    },
    siderFooter: {
        padding: 14,
        background: "#fff",
        borderTop: "1px solid rgba(15,23,42,0.06)",
    },
    brand: {
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "18px 16px 12px",
    },
    logoDot: {
        width: 34,
        height: 34,
        borderRadius: 12,
        background: "linear-gradient(135deg, #6366f1 0%, #22c55e 100%)",
    },
    brandTitle: {
        fontWeight: 900,
        letterSpacing: 0.4,
        fontSize: 16,
        color: "#0f172a",
    },
    brandSub: {
        fontSize: 12,
        color: "#667085",
        marginTop: 2,
    },
    menu: {
        padding: "0 10px 12px",
        background: "transparent",
        borderRight: 0,
        fontWeight: 600,
    },
    avatar: {
        background: "linear-gradient(135deg, #111827 0%, #334155 100%)",
        color: "#fff",
        fontWeight: 800,
    },
    userCard: {
        display: "flex",
        alignItems: "center",
        gap: 10,
    },
    userName: {
        fontWeight: 800,
        color: "#0f172a",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        maxWidth: 140,
    },
    userRole: {
        fontSize: 12,
        color: "#667085",
        marginTop: 2,
    },
    pill: {
        marginLeft: "auto",
        width: 34,
        height: 34,
        borderRadius: 12,
        display: "grid",
        placeItems: "center",
        cursor: "pointer",
        border: "1px solid rgba(15,23,42,0.08)",
        background: "rgba(255,255,255,0.9)",
        userSelect: "none",
    },
    header: {
        background: "transparent",
        borderBottom: "1px solid rgba(15,23,42,0.06)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 18px",
        height: 64,
    },
    headerTitle: {
        fontWeight: 900,
        color: "#0f172a",
        fontSize: 16,
    },
    headerChip: {
        fontSize: 12,
        color: "#475467",
        padding: "6px 10px",
        borderRadius: 999,
        border: "1px solid rgba(15,23,42,0.08)",
        background: "rgba(255,255,255,0.7)",
        backdropFilter: "blur(10px)",
    },
    content: {
        padding: 18,
    },
    glass: {
        minHeight: "calc(100vh - 100px)",
        borderRadius: 20,
        border: "1px solid rgba(15,23,42,0.08)",
        background: "rgba(255,255,255,0.72)",
        backdropFilter: "blur(12px)",
        padding: 18,
        boxShadow: "0 12px 40px rgba(15, 23, 42, 0.08)",
    },
};