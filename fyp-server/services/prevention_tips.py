from services.firebase_app import db


def normalize_tip(raw: dict) -> dict:
    return {
        "id": raw.get("id"),
        "title": raw.get("tip", ""),
        "description": raw.get("desc", ""),
        "quickCheck": raw.get("quick", ""),
    }


class PreventionTipsManager:
    def list_raw(self):
        return [{"id": doc.id, **(doc.to_dict() or {})} for doc in db.collection("preventiontips").stream()]

    def list_normalized(self):
        return [normalize_tip(raw) for raw in self.list_raw()]


prevention_tips_manager = PreventionTipsManager()
