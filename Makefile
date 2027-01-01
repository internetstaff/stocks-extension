#!/usr/bin/make -f

# Copyright (C) 2020 Florijan Hamzic <fh[at]infinicode.de>
# This file is distributed under the same license as the stocks-extension package.

.PHONY: build clean install mrproper package run

EXTENSION_NAME := stocks
UUID := $(EXTENSION_NAME)@infinicode.de
BUGS_URL := https://github.com/internetstaff/stocks-extension/issues

BUILD_DIR := _build

SRC_DIR := $(UUID)
SCHEMAS_DIR := $(SRC_DIR)/schemas
PO_DIR := $(SRC_DIR)/po
LOCALE_DIR := $(SRC_DIR)/locale

JS_FILES := $(wildcard $(SRC_DIR)/*.js)
CSS_FILES := $(wildcard $(SRC_DIR)/*.css)
MEDIA_FILES := $(wildcard $(SRC_DIR)/media)
JS_COMPONENTS := $(SRC_DIR)/ui $(SRC_DIR)/prefs $(SRC_DIR)/services $(SRC_DIR)/lib

SCHEMA_FILES := $(wildcard $(SCHEMAS_DIR)/*.gschema.xml)
COMPILED_SCHEMAS := $(SCHEMAS_DIR)/gschemas.compiled

POT_FILE := $(PO_DIR)/$(UUID).pot
PO_FILES := $(wildcard $(PO_DIR)/*.po)
MO_FILES := $(PO_FILES:$(PO_DIR)/%.po=$(LOCALE_DIR)/%/LC_MESSAGES/$(UUID).mo)
MO_DIR := $(PO_FILES:$(PO_DIR)/%.po=$(LOCALE_DIR)/%/LC_MESSAGES)

TOLOCALIZE := $(JS_FILES) $(SRC_DIR)/lib/translations.js
FILES :=  $(JS_FILES) $(JS_COMPONENTS) $(SCHEMAS_DIR) $(CSS_FILES) ${MEDIA_FILES} $(SRC_DIR)/metadata.json $(MO_FILES)

ifeq ($(strip $(DESTDIR)),)
	INSTALLBASE := $(HOME)/.local
else
	INSTALLBASE := $(DESTDIR)/usr
endif

INSTALLBASE := $(INSTALLBASE)/share/gnome-shell/extensions
INSTALL_DIR := $(INSTALLBASE)/$(UUID)

# Everything `make run` needs lives here and is recreated on every run
RUN_DIR := $(abspath $(BUILD_DIR))/run
RUN_EXTENSION_DIR := $(RUN_DIR)/system/gnome-shell/extensions/$(UUID)
DCONF_PATH := /org/gnome/shell/extensions/$(EXTENSION_NAME)/
# GNOME 49 replaced --nested with --devkit
SHELL_ARGS ?= $(if $(shell gnome-shell --help 2>/dev/null | grep -e --devkit),--devkit,--nested) --wayland

default: build

$(BUILD_DIR):
	mkdir -p $@

$(COMPILED_SCHEMAS): $(SCHEMA_FILES)
	glib-compile-schemas $(SCHEMAS_DIR)

$(LOCALE_DIR)/%/LC_MESSAGES:
	mkdir -p $@

$(PO_DIR):
	mkdir -p $@

$(POT_FILE): $(TOLOCALIZE) | $(PO_DIR)
	xgettext --from-code=UTF-8 --package-name "gnome-shell-extension-$(EXTENSION_NAME)" --msgid-bugs-address=$(BUGS_URL) -k_ -kN_ -o $@.tmp $(TOLOCALIZE)
	@# Keep the tracked .pot unless something other than its creation date changed
	@if [ -f $@ ] && diff -q -I '^"POT-Creation-Date:' $@ $@.tmp >/dev/null; then \
		rm -f $@.tmp; touch $@; \
	else \
		mv $@.tmp $@; \
	fi

$(PO_FILES): $(POT_FILE)
	msgmerge -U --backup=none $@ $<
	touch $@

$(MO_FILES): $(PO_FILES) $(MO_DIR)

$(LOCALE_DIR)/%/LC_MESSAGES/$(UUID).mo: $(PO_DIR)/%.po
	msgfmt -c $< -o $@

build: $(BUILD_DIR) $(MO_FILES)
	rm -rf $(BUILD_DIR)/$(SRC_DIR)
	cp -r --parents $(FILES) $<
	cp README.md $<

# Refresh the .pot/.po files via $(MO_FILES), then let gnome-extensions bundle the
# extension (it compiles schemas and translations itself).
package: $(MO_FILES) | $(BUILD_DIR)
	gnome-extensions pack $(SRC_DIR) --force --out-dir=$(BUILD_DIR) --podir=po $(addprefix --extra-source=,$(notdir $(JS_COMPONENTS)))
	mv -f $(BUILD_DIR)/$(UUID).shell-extension.zip $(BUILD_DIR)/$(EXTENSION_NAME)-extension.zip

install: build
	rm -rf $(INSTALL_DIR)
	mkdir -p $(INSTALL_DIR)
	cp -r $(BUILD_DIR)/${SRC_DIR}/* $(INSTALL_DIR)
	glib-compile-schemas $(INSTALL_DIR)/schemas

# Runs the extension in a nested shell, with a copy of the current stocks settings.
# It is installed there as a system extension: GNOME Shell replaces per-user extensions that have an
# unpublished version with the latest release from extensions.gnome.org.
run: build
	rm -rf $(RUN_DIR)
	mkdir -p $(RUN_EXTENSION_DIR) $(RUN_DIR)/data $(RUN_DIR)/config
	cp -r $(BUILD_DIR)/$(SRC_DIR)/* $(RUN_EXTENSION_DIR)
	glib-compile-schemas $(RUN_EXTENSION_DIR)/schemas
	dconf dump $(DCONF_PATH) > $(RUN_DIR)/settings.ini
	XDG_DATA_HOME=$(RUN_DIR)/data XDG_CONFIG_HOME=$(RUN_DIR)/config \
	XDG_DATA_DIRS=$(RUN_DIR)/system:$${XDG_DATA_DIRS:-/usr/local/share:/usr/share} \
	dbus-run-session -- sh -c '\
		dconf load $(DCONF_PATH) < $(RUN_DIR)/settings.ini && \
		gsettings set org.gnome.shell enabled-extensions "[\"$(UUID)\"]" && \
		gsettings set org.gnome.shell welcome-dialog-last-shown-version 999 && \
		exec gnome-shell $(SHELL_ARGS)'

clean:
	rm -f $(MO_FILES)

mrproper: clean
	rm -rf $(BUILD_DIR) $(LOCALE_DIR)
