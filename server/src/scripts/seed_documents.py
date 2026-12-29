from datetime import datetime

from sqlalchemy import select

from src.config.db_config import Base, SessionLocal, engine
from src.models.document_model import Document
from src.models.user_model import User  # noqa: F401


DOCUMENTS = [
    (
        1,
        "vpn_and_Remote_Access_Policy.pdf",
        "network related pdf",
        "vpn_and_Remote_Access_Policy.pdf",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/vpn_and_Remote_Access_Policy.pdf",
        68557,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:10:12.984353",
    ),
    (
        2,
        "Software_Licensing_and_Installation_Policy.pdf",
        "software licencing related document",
        "Software_Licensing_and_Installation_Policy.pdf",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Software_Licensing_and_Installation_Policy.pdf",
        68820,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:10:46.160235",
    ),
    (
        3,
        "Printer_Scanner_and_Peripheral_Support_Policy.txt",
        "Printer, Scanner and Peripheral Support Policy",
        "Printer_Scanner_and_Peripheral_Support_Policy.txt",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Printer_Scanner_and_Peripheral_Support_Policy.txt",
        18527,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:11:45.782678",
    ),
    (
        4,
        "Password_MFA and_Account_Access_Policy.pdf",
        "account password related issue",
        "Password_MFA and_Account_Access_Policy.pdf",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Password_MFA%20and_Account_Access_Policy.pdf",
        68361,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:12:48.771697",
    ),
    (
        5,
        "Onboarding_and_Offboarding_IT_Checklist_and_FAQ.txt",
        "onboardding and offboarding IT checklist",
        "Onboarding_and_Offboarding_IT_Checklist_and_FAQ.txt",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Onboarding_and_Offboarding_IT_Checklist_and_FAQ.txt",
        21180,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:13:14.286725",
    ),
    (
        6,
        "Incident_Management_and_Major_Outage_SOP.txt",
        "Incident Management and major Outage",
        "Incident_Management_and_Major_Outage_SOP.txt",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Incident_Management_and_Major_Outage_SOP.txt",
        18928,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:14:12.626913",
    ),
    (
        7,
        "IT_Helpdesk_SLA_and_Ticket_Lifecycle_Policy.pdf",
        "Ticket lifecycle policy",
        "IT_Helpdesk_SLA_and_Ticket_Lifecycle_Policy.pdf",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/IT_Helpdesk_SLA_and_Ticket_Lifecycle_Policy.pdf",
        69149,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:16:29.481688",
    ),
    (
        8,
        "Hardware_Lifecycle_and_Replacement_Policy.pdf",
        "Hardware lifecycle and replacement policy",
        "Hardware_Lifecycle_and_Replacement_Policy.pdf",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Hardware_Lifecycle_and_Replacement_Policy.pdf",
        68877,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:17:24.820987",
    ),
    (
        9,
        "Email_Collaboration_and_Phishing_Policy.txt",
        "Email collaboration and phising policy",
        "Email_Collaboration_and_Phishing_Policy.txt",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Email_Collaboration_and_Phishing_Policy.txt",
        18475,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:17:52.814896",
    ),
    (
        10,
        "Data_Backup_Recovery_and_Cloud_Storage Policy.pdf",
        "Data backup recovery",
        "Data_Backup_Recovery_and_Cloud_Storage Policy.pdf",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Data_Backup_Recovery_and_Cloud_Storage%20Policy.pdf",
        68570,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:18:58.199824",
    ),
    (
        11,
        "Corporate_Wi-Fi_and_Office_Network_Policy.txt",
        "corporate wifi and office network related policy",
        "Corporate_Wi-Fi_and_Office_Network_Policy.txt",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/Corporate_Wi-Fi_and_Office_Network_Policy.txt",
        18728,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:19:48.965606",
    ),
    (
        12,
        "BYOD_and_Mobile_Device_Security_Policy.txt",
        "Mobile device security related policy",
        "BYOD_and_Mobile_Device_Security_Policy.txt",
        "https://ithelpdeskltm.blob.core.windows.net/itdocupload/BYOD_and_Mobile_Device_Security_Policy.txt",
        18521,
        "itdocupload",
        "Indexed",
        3,
        "2026-12-29 05:20:10.304356",
    ),
]


def seed_documents() -> None:
    Base.metadata.create_all(bind=engine)
    inserted = 0
    skipped = 0

    with SessionLocal() as db:
        try:
            for values in DOCUMENTS:
                (
                    document_id,
                    document_name,
                    document_description,
                    document_blob_name,
                    document_hosted_url,
                    document_size,
                    document_container_name,
                    document_status,
                    uploaded_by,
                    uploaded_at,
                ) = values

                existing = db.get(Document, document_id)
                if existing is not None:
                    if existing.document_name != document_name:
                        raise ValueError(
                            f"Document ID {document_id} is already used by "
                            f"{existing.document_name!r}"
                        )
                    skipped += 1
                    continue

                name_match = db.scalar(
                    select(Document).where(
                        Document.document_name == document_name
                    )
                )
                blob_match = db.scalar(
                    select(Document).where(
                        Document.document_blob_name == document_blob_name
                    )
                )
                if name_match is not None or blob_match is not None:
                    raise ValueError(
                        f"Document name or blob name already exists: "
                        f"{document_name!r}"
                    )

                db.add(
                    Document(
                        document_id=document_id,
                        document_name=document_name,
                        document_description=document_description,
                        document_blob_name=document_blob_name,
                        document_hosted_url=document_hosted_url,
                        document_size=document_size,
                        document_container_name=document_container_name,
                        document_status=document_status,
                        uploaded_by=uploaded_by,
                        uploaded_at=datetime.fromisoformat(uploaded_at),
                    )
                )
                inserted += 1

            db.commit()
        except Exception:
            db.rollback()
            raise

    print(f"Document seed complete: inserted {inserted}, skipped {skipped}.")


if __name__ == "__main__":
    seed_documents()
