"""Read-only Industry preflight regressions. Run with py -3 -B Tools/test-inputs.py."""
from pathlib import Path
from unittest import TestCase, main, mock
import runpy
import re

package = runpy.run_path(str(Path(__file__).with_name("package-local.py")))
scope = package["inputs"].__globals__


class IndustryInputs(TestCase):
    def test_builtin_instance_module(self):
        desc = package["read"](package["descriptor"])
        package["check_dependencies"](desc)
        instance = next(p for p in desc["Plugins"] if p["Name"] == "AbstractInstance")
        del instance["BasePlugin"]
        with self.assertRaisesRegex(RuntimeError, "Unexpected dependency"):
            package["check_dependencies"](desc)

    def test_overlays(self):
        final = package["approved"]()
        for key in ("frame-assets", "walk-assets"):
            for item in package["read"](package["module"] / "Developer" / (key + ".json")):
                self.assertEqual(final["Works/" + item["name"] + ".uasset"], item["asset"])

    def test_duplicate_import_rejected(self):
        original = package["read"]

        def duplicate(path):
            rows = original(path)
            if path.name == "walk-assets.json":
                rows[-1] = rows[0]
            return rows

        with mock.patch.dict(scope, read=duplicate), self.assertRaisesRegex(RuntimeError, "duplicate layer"):
            package["approved"]()

    def test_content_drift_rejected(self):
        for change in ("absent", "changed", "unreviewed"):
            hashes = package["approved"]()
            key = next(iter(hashes))
            if change == "absent":
                del hashes[key]
            elif change == "changed":
                hashes[key] = "0" * 64
            else:
                hashes["Works/Unreviewed.uasset"] = "0" * 64
            with self.subTest(change=change), mock.patch.dict(scope, batch=lambda items: hashes):
                with self.assertRaisesRegex(RuntimeError, "inventory differs" if change == "unreviewed" else "Missing or stale"):
                    package["inputs"]()

    def test_source_payload(self):
        # Check the actual selection without creating an archive or an SDK.
        with mock.patch.dict(scope, verify=lambda: None):
            paths = package["source_payload"]()
        self.assertEqual(sum(p.endswith(".uasset") for p in paths), 2980)
        self.assertFalse(any(p.startswith(".qa/") or "private-import" in p or
                             "works-before-" in p or "IndustryRecipeValues.inl" in p for p in paths))
        self.assertIn("Developer/Verification/content.json", paths)

    def test_previous_audit_is_ineligible(self):
        for count in (466, 791, 792):
            with self.subTest(count=count), self.assertRaisesRegex(RuntimeError, "Fresh Industry"):
                package["audit_rows"](("PASS old audit\n" * count).encode())
        with self.assertRaisesRegex(RuntimeError, "Fresh Industry"):
            package["audit_rows"](b"PASS no global production recipe catalogue\n" + b"PASS editor check\n"*874)
        rows = b"PASS no global production recipe catalogue\nPASS 80 distance assemblies\n" + b"PASS editor check\n"*873
        with self.assertRaisesRegex(RuntimeError, "Fresh Industry"):
            package["audit_rows"](rows)
        catalog = package["module"] / "Source/FactoryIndustry/Private/IndustryNativeRoles.inl"
        keys = re.findall(r'\{TEXT\("[^"]+"\),TEXT\("([^"]+)"\)', catalog.read_text())
        checks = [f"PASS {key} trim and terminal alignment at five rotations\n".encode() for key in keys]
        rows += b"PASS editor check\n" * 79 + b"".join(checks)
        with self.assertRaisesRegex(RuntimeError, "Fresh Industry"):
            package["audit_rows"](rows + b"PASS editor check\n" * 41)
        markers = [f"PASS {key} single transform placement guides at five rotations\n".encode() for key in keys]
        effects = [f"PASS {key} isolated construction geometry\n".encode() for key in keys]
        total = b"PASS 53 transport and 19 power guides\n"
        rows += b"".join(markers + effects) + total
        self.assertEqual(len(package["audit_rows"](rows)), 1015)
        for missing in (checks[-1], markers[-1], effects[-1], total):
            with self.subTest(missing=missing), self.assertRaisesRegex(RuntimeError, "Fresh Industry"):
                package["audit_rows"](rows.replace(missing, checks[0]))
        with self.assertRaises(RuntimeError):
            package["audit_rows"](rows + b"FAIL test\n")


if __name__ == "__main__":
    main()
