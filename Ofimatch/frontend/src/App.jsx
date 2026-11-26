import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./App.css";
import Navbar from "./components/Navbar";
import Inicio from "./pages/inicio";
import Login from "./pages/login";
import Registro from "./pages/registro";
import PerfilTrabajador from "./pages/perfilTrabajador";
import Trabajador from "./pages/trabajador";
import Admin from "./pages/admin";
import PerfilCliente from "./pages/perfilCliente";
import Reservar from "./pages/reservar";
import MisReservas from "./pages/misReservas";

function App() {
    return (
        <BrowserRouter>

            <Navbar />

            <Routes>
                <Route
                    path="/trabajador"
                    element={<Trabajador />}
                />
                <Route path="/"
                    element={<Inicio />} />

                <Route path="/login"
                    element={<Login />} />

                <Route path="/register"
                    element={<Registro />} />

                <Route
                    path="/perfil-trabajador/:trabajadorId"
                    element={<PerfilTrabajador />}
                />
                <Route
                    path="/cliente"
                    element={<Inicio />}
                />
                <Route
                    path="/admin"
                    element={<Admin />}

                />
                <Route
                    path="/perfil-trabajador"
                    element={<PerfilTrabajador />}
                />
                <Route
                    path="/perfil-trabajador/:trabajadorId"
                    element={<PerfilTrabajador />}
                />
                <Route path="/mi-perfil" element={<PerfilCliente />} />

                <Route path="/reservar/:trabajadorId" element={<Reservar />} />

                <Route path="/mis-reservas" element={<MisReservas />} />
                
            </Routes>


        </BrowserRouter>
    );
}

export default App;