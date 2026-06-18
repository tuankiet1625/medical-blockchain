import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AuthGuard } from "./components/AuthGuard";

// Import pages
import { DashboardPage } from "./pages/Dashboard";
import { LoginPage } from "./pages/Login";
import { RegisterPage } from "./pages/Register";
import { AuditLogPage } from "./pages/Audit";
import { ConsentsPage } from "./pages/Consents";
import { PatientsPage } from "./pages/Patients";
import { PatientDetailPage } from "./pages/PatientDetail";
import { PrescriptionsPage } from "./pages/Prescriptions";
import { CreatePrescriptionPage } from "./pages/NewPrescription";
import { ProfilePage } from "./pages/Profile";
import { MedicalRecordsPage } from "./pages/Records";
import { MedicalRecordDetailPage } from "./pages/RecordDetail";
import { VisitsPage } from "./pages/Visits";
import { CreateVisitPage } from "./pages/NewVisit";

// Layout component
const RootLayout = () => (
  <AuthProvider>
    <Outlet />
  </AuthProvider>
);

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        index: true,
        element: (
          <AuthGuard>
            <DashboardPage />
          </AuthGuard>
        ),
      },
      {
        path: "login",
        element: <LoginPage />,
      },
      {
        path: "register",
        element: <RegisterPage />,
      },
      {
        path: "audit",
        element: (
          <AuthGuard>
            <AuditLogPage />
          </AuthGuard>
        ),
      },
      {
        path: "consents",
        element: (
          <AuthGuard>
            <ConsentsPage />
          </AuthGuard>
        ),
      },
      {
        path: "patients",
        children: [
          {
            index: true,
            element: (
              <AuthGuard>
                <PatientsPage />
              </AuthGuard>
            ),
          },
          {
            path: ":id",
            element: (
              <AuthGuard>
                <PatientDetailPage />
              </AuthGuard>
            ),
          },
        ],
      },
      {
        path: "prescriptions",
        children: [
          {
            index: true,
            element: (
              <AuthGuard>
                <PrescriptionsPage />
              </AuthGuard>
            ),
          },
          {
            path: "new",
            element: (
              <AuthGuard>
                <CreatePrescriptionPage />
              </AuthGuard>
            ),
          },
        ],
      },
      {
        path: "profile",
        element: (
          <AuthGuard>
            <ProfilePage />
          </AuthGuard>
        ),
      },
      {
        path: "records",
        children: [
          {
            index: true,
            element: (
              <AuthGuard>
                <MedicalRecordsPage />
              </AuthGuard>
            ),
          },
          {
            path: ":id",
            element: (
              <AuthGuard>
                <MedicalRecordDetailPage />
              </AuthGuard>
            ),
          },
        ],
      },
      {
        path: "visits",
        children: [
          {
            index: true,
            element: (
              <AuthGuard>
                <VisitsPage />
              </AuthGuard>
            ),
          },
          {
            path: "new",
            element: (
              <AuthGuard>
                <CreateVisitPage />
              </AuthGuard>
            ),
          },
        ],
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
