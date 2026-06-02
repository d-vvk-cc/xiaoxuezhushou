import { useState } from 'react';
import { View, Text, Button, Input, Picker } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { api, BusinessError } from '../../services/api';
import './index.scss';

const GENDERS: Array<{ value: 'male' | 'female' | 'other'; label: string }> = [
  { value: 'male', label: '男孩' },
  { value: 'female', label: '女孩' },
  { value: 'other', label: '不便说' },
];

const GRADES = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];

export default function ChildEdit() {
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [gradeIdx, setGradeIdx] = useState(1); // 默认二年级（MVP 重点年级）
  const [birthday, setBirthday] = useState('2017-09-01');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    if (!nickname.trim() || nickname.length > 16) {
      Taro.showToast({ title: '昵称 1~16 字', icon: 'none' });
      return;
    }
    if (submitting) return;
    setSubmitting(true);

    try {
      const res = await api.createChild({
        nickname: nickname.trim(),
        gender,
        grade: gradeIdx + 1,
        birthday,
      });

      // 年级-生日不一致 → 先软提示，再回首页（不 block）
      if (res.warnings.length > 0) {
        const w = res.warnings[0];
        await Taro.showModal({
          title: '提示',
          content: `${w.message}\n（这不会影响保存）`,
          showCancel: false,
          confirmText: '我知道了',
        });
      }

      Taro.showToast({ title: '添加成功', icon: 'success' });
      // 跳教材绑定（第一次添加必选）
      setTimeout(() => {
        Taro.redirectTo({ url: `/pages/binding-pick/index?childId=${res.child.id}&first=1` });
      }, 500);
    } catch (e: unknown) {
      if (e instanceof BusinessError && e.errorKey === 'CHILD_LIMIT_REACHED') {
        await Taro.showModal({
          title: '已达上限',
          content: '每个账号最多添加 5 个孩子档案。',
          showCancel: false,
        });
      }
      // 其他错 api 层已 toast
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View className="child-edit">
      <View className="child-edit__card">
        <View className="child-edit__field">
          <Text className="child-edit__label">昵称</Text>
          <Input
            className="child-edit__input"
            placeholder="例如：小明"
            maxlength={16}
            value={nickname}
            onInput={(e) => setNickname(e.detail.value)}
          />
        </View>

        <View className="child-edit__field">
          <Text className="child-edit__label">性别</Text>
          <View className="child-edit__genders">
            {GENDERS.map((g) => (
              <View
                key={g.value}
                className={`child-edit__gender ${gender === g.value ? 'child-edit__gender--on' : ''}`}
                onClick={() => setGender(g.value)}
              >
                <Text>{g.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="child-edit__field">
          <Text className="child-edit__label">年级</Text>
          <Picker mode="selector" range={GRADES} value={gradeIdx} onChange={(e) => setGradeIdx(Number(e.detail.value))}>
            <View className="child-edit__picker">
              <Text>{GRADES[gradeIdx]}</Text>
              <Text className="child-edit__picker-chev">›</Text>
            </View>
          </Picker>
        </View>

        <View className="child-edit__field">
          <Text className="child-edit__label">出生日期</Text>
          <Picker
            mode="date"
            value={birthday}
            start="2010-01-01"
            end="2025-12-31"
            onChange={(e) => setBirthday(e.detail.value)}
          >
            <View className="child-edit__picker">
              <Text>{birthday}</Text>
              <Text className="child-edit__picker-chev">›</Text>
            </View>
          </Picker>
        </View>

        <Text className="child-edit__hint">
          年级和出生日期差得比较大时，我们会提示但不阻止保存。
        </Text>
      </View>

      <Button className="child-edit__submit" loading={submitting} onClick={onSubmit}>
        保存并选教材
      </Button>
    </View>
  );
}
