import DriverForm from '../components/DriverForm';
import Card from '../components/ui/Card';
import PageHeading from '../components/ui/PageHeading';

export default function AddDriver() {
  return (
    <>
      <PageHeading
        title="Register New Driver"
        subtitle="Driver Registry / New Driver Registration"
      />
      <div className="form-layout">
        <DriverForm />
        <aside>
          <Card title="Pre-Registration Checklist">
            <ol className="checklist">
              <li>Verify driver's full legal name</li>
              <li>Validate driver's license number format</li>
              <li>Confirm active Philippine mobile number</li>
              <li>Verify complete residential address</li>
            </ol>
          </Card>
          <Card title="Data Protection & Integrity" className="secure-card">
            <p>
              Driver records are protected under municipal data governance policies and restricted
              to authorized enforcement personnel.
            </p>
          </Card>
        </aside>
      </div>
    </>
  );
}
