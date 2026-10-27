import DriverForm from '../components/DriverForm';
import Card from '../components/ui/Card';
import PageHeading from '../components/ui/PageHeading';
export default function AddDriver() { return <><PageHeading title="Register a new driver" subtitle="Drivers / Add new driver" /><div className="form-layout"><DriverForm /><aside><Card title="Before you save"><ol className="checklist"><li>Confirm the full name</li><li>Check the license number</li><li>Verify contact details</li><li>Save the driver record</li></ol></Card><Card title="Secure records" className="secure-card"><p>Driver records are protected by role-based access.</p></Card></aside></div></>; }
