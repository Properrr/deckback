#!/usr/bin/env python3
"""L0 tests for scripts/steam_shortcuts.py: the installer's writes into Steam's files.

`add` must store `appid = grid_id(exe, appname)` so `art` and Steam name the grid files alike.
`layout` must choose Deckback's layout without disturbing any other app or a user's own choice.
"""
import argparse
import importlib.util
import os
import shutil
import tempfile
import unittest
from unittest import mock

_HERE = os.path.dirname(os.path.abspath(__file__))
_SPEC = importlib.util.spec_from_file_location(
    "steam_shortcuts", os.path.join(_HERE, "..", "..", "scripts", "steam_shortcuts.py"))
ss = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(ss)


def _add_args(vdf, **over):
    a = dict(appname="Deckback", exe="/usr/bin/flatpak",
             launch_options="run io.github.properrr.deckback", start_dir="/home/deck/",
             icon="", force=True, vdf=vdf)
    a.update(over)
    return argparse.Namespace(**a)


def _entries(vdf):
    _root, items = ss.load_shortcuts(vdf)
    return items


def _matching(vdf, appname="Deckback"):
    return [e for (_t, _k, e) in _entries(vdf) if ss._matches(e, appname)]


class Add(unittest.TestCase):
    def test_add_into_existing_empty_vdf_round_trips_with_a_crc_appid(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "shortcuts.vdf")
            ss.dump_shortcuts(vdf, "shortcuts", [])  # a valid, empty shortcuts.vdf
            self.assertEqual(0, ss.cmd_add(_add_args(vdf)))

            ms = _matching(vdf)
            self.assertEqual(len(ms), 1)
            entry = ms[0]
            self.assertEqual(ss._entry_field(entry, "AppName"), "Deckback")
            self.assertEqual(ss._entry_field(entry, "Exe"), "/usr/bin/flatpak")
            self.assertEqual(ss._entry_field(entry, "LaunchOptions"),
                             "run io.github.properrr.deckback")
            want_id = ss.grid_id("/usr/bin/flatpak", "Deckback")
            # The stored appid AND art_id() both resolve to grid_id.
            self.assertEqual(ss._entry_field(entry, "appid"), want_id & 0xFFFFFFFF)
            self.assertEqual(ss.art_id(entry, "/usr/bin/flatpak", "Deckback"), want_id)

    def test_add_is_idempotent_no_duplicate_tiles(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "shortcuts.vdf")
            ss.dump_shortcuts(vdf, "shortcuts", [])
            ss.cmd_add(_add_args(vdf))
            ss.cmd_add(_add_args(vdf))
            self.assertEqual(len(_matching(vdf)), 1)

    def test_add_preserves_other_non_steam_games(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "shortcuts.vdf")
            other = ss._new_shortcut_entry(0x81000000, "Some Other Game", "/x", "/", "", "")
            ss.dump_shortcuts(vdf, "shortcuts", [(0x00, "0", other)])
            ss.cmd_add(_add_args(vdf))
            names = {ss._entry_field(e, "AppName") for (_t, _k, e) in _entries(vdf)}
            self.assertEqual(names, {"Some Other Game", "Deckback"})
            # entries are re-keyed 0..n-1
            self.assertEqual([k for (_t, k, _e) in _entries(vdf)], ["0", "1"])

    def test_add_creates_a_fresh_vdf_when_the_target_is_absent(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "config", "shortcuts.vdf")  # dir does not exist yet
            self.assertEqual(0, ss.cmd_add(_add_args(vdf)))
            self.assertTrue(os.path.isfile(vdf))
            self.assertEqual(len(_matching(vdf)), 1)

    def test_add_names_the_icon_art_installs(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "shortcuts.vdf")
            assets = os.path.join(d, "assets")
            os.makedirs(assets)
            with open(os.path.join(assets, "icon.png"), "wb") as f:
                f.write(b"png")
            self.assertEqual(ss.cmd_add(_add_args(vdf)), 0)
            self.assertEqual(ss.cmd_art(argparse.Namespace(vdf=vdf, appname="Deckback",
                                                           assets=assets)), 0)
            icon = ss._entry_field(_matching(vdf)[0], "icon")
            self.assertTrue(os.path.isfile(icon), f"icon field names a missing file: {icon!r}")

    def test_add_keeps_an_explicit_icon(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "shortcuts.vdf")
            self.assertEqual(ss.cmd_add(_add_args(vdf, icon="/opt/mine.png")), 0)
            self.assertEqual(ss._entry_field(_matching(vdf)[0], "icon"), "/opt/mine.png")

    def test_add_writes_a_backup_when_editing_an_existing_file(self):
        with tempfile.TemporaryDirectory() as d:
            vdf = os.path.join(d, "shortcuts.vdf")
            ss.dump_shortcuts(vdf, "shortcuts", [])
            ss.cmd_add(_add_args(vdf))
            self.assertTrue(os.path.isfile(vdf + ".deckback.bak"))



class AddForEveryUser(unittest.TestCase):
    """`add` without --vdf, against a throwaway HOME."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        env = mock.patch.dict(os.environ, {"HOME": self.tmp.name})
        env.start()
        self.addCleanup(env.stop)
        self.userdata = os.path.join(self.tmp.name, ".local", "share", "Steam", "userdata")

    def vdf(self, user):
        return os.path.join(self.userdata, user, "config", "shortcuts.vdf")

    def users(self, *names):
        for n in names:
            os.makedirs(os.path.dirname(self.vdf(n)))

    def test_every_user_gets_the_tile_and_user_0_does_not(self):
        self.users("0", "111", "222")
        ss.dump_shortcuts(self.vdf("222"), "shortcuts", [])  # one user has non-Steam games already
        self.assertEqual(ss.cmd_add(_add_args("")), 0)
        for user in ("111", "222"):
            entries = _matching(self.vdf(user))
            self.assertEqual(len(entries), 1, user)
            self.assertIn(os.sep + user + os.sep, ss._entry_field(entries[0], "icon"))
        self.assertFalse(os.path.exists(self.vdf("0")))

    def test_an_unreadable_file_is_left_alone_and_does_not_stop_the_other_users(self):
        self.users("100", "200", "300")
        damaged = {"100": b"", "300": b"\x00shortcuts\x00\x01trunc"}
        for user, data in damaged.items():
            with open(self.vdf(user), "wb") as f:
                f.write(data)
        assets = os.path.join(self.tmp.name, "assets")
        os.makedirs(assets)
        with open(os.path.join(assets, "icon.png"), "wb") as f:
            f.write(b"png")
        self.assertEqual(ss.cmd_add(_add_args("")), 0)
        self.assertEqual(ss.cmd_art(argparse.Namespace(vdf="", assets=assets, appname="Deckback")), 0)
        self.assertEqual(len(_matching(self.vdf("200"))), 1)
        self.assertEqual(ss.cmd_remove(argparse.Namespace(vdf="", appname="Deckback", keep_last=False,
                                                          force=True)), 0)
        self.assertEqual(_matching(self.vdf("200")), [])
        for user, data in damaged.items():
            with open(self.vdf(user), "rb") as f:
                self.assertEqual(f.read(), data)

    def test_only_unreadable_files_is_a_failure(self):
        self.users("100")
        open(self.vdf("100"), "wb").close()
        self.assertEqual(ss.cmd_add(_add_args("")), 3)

    def test_no_signed_in_user_is_an_environment_failure(self):
        self.users("0")
        self.assertEqual(ss.cmd_add(_add_args("")), 3)


class Layout(unittest.TestCase):
    """`layout` against a throwaway Steam directory."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.steam = os.path.join(self.tmp.name, "Steam")
        os.makedirs(os.path.join(self.steam, "userdata", "111", "config"))
        self.template = os.path.join(self.tmp.name, "steam_input.vdf")
        with open(self.template, "w") as f:
            f.write('"controller_mappings" {}')
        self.configset = os.path.join(self.steam, "steamapps", "common", "Steam Controller Configs",
                                      "111", "config", ss.CONFIGSET_FILE)
        self.installed = os.path.join(self.steam, "controller_base", "templates", ss.LAYOUT_FILE)

    def layout(self, **over):
        args = dict(appname="Deckback", template=self.template, remove=False, steam_dir=self.steam,
                    force=True)
        args.update(over)
        return ss.cmd_layout(argparse.Namespace(**args))

    def seed(self, text):
        os.makedirs(os.path.dirname(self.configset), exist_ok=True)
        with open(self.configset, "w") as f:
            f.write(text)

    def text(self):
        with open(self.configset) as f:
            return f.read()

    def test_creates_the_configset_and_installs_the_template(self):
        self.assertEqual(self.layout(), 0)
        self.assertTrue(os.path.isfile(self.installed))
        self.assertEqual(self.text(), '"controller_config"\n{\n\t"deckback"\n\t{\n'
                                      f'\t\t"template"\t\t"{ss.LAYOUT_FILE}"\n\t}}\n}}\n')

    def test_keeps_every_other_app_and_backs_up_once(self):
        seed = '"controller_config"\n{\n\t"primehack"\n\t{\n\t\t"template"\t\t"x.vdf"\n\t}\n}\n'
        self.seed(seed)
        self.layout()
        self.assertIn('"primehack"', self.text())
        self.assertIn('"deckback"', self.text())
        with open(self.configset + ".deckback.bak") as f:
            self.assertEqual(f.read(), seed)

    def test_is_idempotent(self):
        self.layout()
        once = self.text()
        self.layout()
        self.assertEqual(self.text(), once)

    def test_leaves_a_layout_the_user_chose(self):
        seed = '"controller_config"\n{\n\t"deckback"\n\t{\n\t\t"workshop"\t\t"123"\n\t}\n}\n'
        self.seed(seed)
        self.assertEqual(self.layout(), 0)
        self.assertEqual(self.text(), seed)

    def test_covers_every_steam_user(self):
        os.makedirs(os.path.join(self.steam, "userdata", "222", "config"))
        self.layout()
        other = self.configset.replace(os.sep + "111" + os.sep, os.sep + "222" + os.sep)
        self.assertTrue(os.path.isfile(other))

    def test_a_file_that_is_no_configset_is_left_alone(self):
        self.seed("garbage")
        self.assertEqual(self.layout(), 3)
        self.assertEqual(self.text(), "garbage")

    def test_remove_undoes_it_and_keeps_the_rest(self):
        self.seed('"controller_config"\n{\n\t"primehack"\n\t{\n\t\t"workshop"\t\t"9"\n\t}\n}\n')
        before = self.text()
        self.layout()
        self.assertEqual(self.layout(template="", remove=True), 0)
        self.assertEqual(self.text(), before)
        self.assertFalse(os.path.exists(self.installed))

    def test_remove_leaves_a_layout_the_user_chose(self):
        seed = '"controller_config"\n{\n\t"deckback"\n\t{\n\t\t"workshop"\t\t"123"\n\t}\n}\n'
        self.seed(seed)
        self.layout(template="", remove=True)
        self.assertEqual(self.text(), seed)

    def test_no_steam_user_is_an_environment_failure(self):
        shutil.rmtree(os.path.join(self.steam, "userdata"))
        self.assertEqual(self.layout(), 3)

    def test_refuses_while_steam_runs(self):
        with mock.patch.object(ss, "_steam_running", return_value=True):
            self.assertEqual(self.layout(force=False), 3)
        self.assertFalse(os.path.exists(self.configset))

    def test_needs_a_template_unless_removing(self):
        self.assertEqual(self.layout(template=""), 2)

    def test_shipped_layout_binds_both_trackpads_to_keypad_arrows(self):
        path = os.path.join(os.path.dirname(__file__), "..", "..", "config", "steam_input.vdf")
        with open(path, encoding="utf-8-sig") as f:
            text = f.read()
        self.assertIn('"controller_neptune"', text)
        for key in ("KEYPAD_8", "KEYPAD_2", "KEYPAD_4", "KEYPAD_6"):
            self.assertEqual(text.count(f"key_press {key}"), 2, key)

    def test_shipped_layout_binds_the_rear_grips_as_documented(self):
        """L4 = X, R4 = Y, L5 = A, R5 = B. Steam's `_upper` grips are L4 and R4, the plain ones L5 and
        R5. R4 is the documented gesture toggle, so swapping the pairs would turn it into Back."""
        path = os.path.join(os.path.dirname(__file__), "..", "..", "config", "steam_input.vdf")
        with open(path, encoding="utf-8-sig") as f:
            text = f.read()
        l4, r4 = "button_back_left_upper", "button_back_right_upper"
        l5, r5 = "button_back_left", "button_back_right"
        for grip, button in ((l4, "X"), (r4, "Y"), (l5, "A"), (r5, "B")):
            self.assertRegex(text, rf'"{grip}"\s*\{{\s*"activators"\s*\{{\s*"Full_Press"\s*\{{\s*'
                                   rf'"bindings"\s*\{{\s*"binding"\s*"xinput_button {button}"')

if __name__ == "__main__":
    unittest.main()
